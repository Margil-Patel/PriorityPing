"""
message_controller.py — /api/messages/* routes

Routes:
  POST /api/messages/ingest      — Receive raw message from WA service
  GET  /api/messages/important   — Return filtered high/medium priority feed
  GET  /api/messages/stats       — Count stats per category/priority
"""

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

from app.models.message import Message, Classification
from app.services.keyword_service import prefilter
from app.services.ai_service import classify_message
from app.services.notification_service import notify_important_message
from app.models.user import User

router = APIRouter(prefix="/api/messages", tags=["messages"])


# ── Request / Response schemas ─────────────────────────────────────────────────
class IngestRequest(BaseModel):
    group_id: str
    sender: str
    text: str
    timestamp: int
    message_id: str


class ClassificationOut(BaseModel):
    id: str
    message_id: str
    group_id: str
    text: str
    priority: str
    category: str
    urgency_score: float
    deadline_detected: bool
    action_required: bool
    keywords_found: List[str]
    summary: Optional[str]
    classified_by: str
    timestamp: int
    classified_at: str


# ── Background classification task ────────────────────────────────────────────
async def _classify_and_store(message: Message):
    """
    Background task: runs keyword pre-filter → OpenAI → stores Classification.
    Fires a push notification if priority is high.
    """
    try:
        pre = prefilter(message.text)

        if pre["skip_ai"]:
            result = pre["result"]
        else:
            result = await classify_message(
                text=message.text,
                category_hint=pre["category_hint"],
                keywords_found=pre["keywords_found"],
            )

        classification = Classification(
            message_id=str(message.id),
            group_id=message.group_id,
            text=message.text,
            priority=result.get("priority", "low"),
            category=result.get("category", "other"),
            urgency_score=result.get("urgency_score", 0.0),
            deadline_detected=result.get("deadline_detected", False),
            action_required=result.get("action_required", False),
            keywords_found=result.get("keywords_found", []),
            summary=result.get("summary"),
            classified_by=result.get("classified_by", "ai"),
            timestamp=message.timestamp,
        )
        await classification.insert()

        # Mark message as processed
        message.is_processed = True
        await message.save()

        # Push notification for high-priority messages
        if classification.priority == "high":
            # Find users monitoring this group
            users = await User.find(
                {"synced_groups": message.group_id, "fcm_token": {"$ne": None}}
            ).to_list()
            for user in users:
                if user.fcm_token:
                    await notify_important_message(
                        fcm_token=user.fcm_token,
                        category=classification.category,
                        text=message.text,
                        group_id=message.group_id,
                    )

        print(f"[MSG] Classified: priority={classification.priority} category={classification.category}")

    except Exception as e:
        print(f"[MSG] Classification error for message {message.id}: {e}")


# ── Routes ────────────────────────────────────────────────────────────────────
@router.post("/ingest", status_code=202)
async def ingest_message(payload: IngestRequest, background_tasks: BackgroundTasks):
    """
    Receive a raw WhatsApp message from the WA service.
    Saves immediately, then classifies in the background.
    """
    # Deduplicate by message_id
    existing = await Message.find_one(Message.message_id == payload.message_id)
    if existing:
        return {"status": "duplicate", "message_id": payload.message_id}

    message = Message(
        group_id=payload.group_id,
        sender=payload.sender,
        text=payload.text,
        timestamp=payload.timestamp,
        message_id=payload.message_id,
    )
    await message.insert()

    background_tasks.add_task(_classify_and_store, message)

    return {"status": "accepted", "id": str(message.id)}


@router.get("/important", response_model=List[ClassificationOut])
async def get_important_messages(
    priority: Optional[str] = Query(None, description="Filter: high, medium, low"),
    category: Optional[str] = Query(None),
    group_id: Optional[str] = Query(None),
    limit: int = Query(50, le=200),
    skip: int = Query(0),
):
    """
    Return the filtered feed of classified messages.
    By default returns high + medium priority.
    """
    query = {}

    if priority:
        query["priority"] = priority
    else:
        query["priority"] = {"$in": ["high", "medium"]}

    if category:
        query["category"] = category

    if group_id:
        query["group_id"] = group_id

    classifications = (
        await Classification.find(query)
        .sort([("timestamp", -1)])
        .skip(skip)
        .limit(limit)
        .to_list()
    )

    return [
        ClassificationOut(
            id=str(c.id),
            message_id=c.message_id,
            group_id=c.group_id,
            text=c.text,
            priority=c.priority,
            category=c.category,
            urgency_score=c.urgency_score,
            deadline_detected=c.deadline_detected,
            action_required=c.action_required,
            keywords_found=c.keywords_found,
            summary=c.summary,
            classified_by=c.classified_by,
            timestamp=c.timestamp,
            classified_at=c.classified_at.isoformat(),
        )
        for c in classifications
    ]


@router.get("/stats")
async def get_stats():
    """Return count breakdown by priority and category."""
    pipeline = [
        {"$group": {"_id": {"priority": "$priority", "category": "$category"}, "count": {"$sum": 1}}},
    ]
    result = await Classification.aggregate(pipeline).to_list()
    return {"stats": result, "total": await Classification.count()}
