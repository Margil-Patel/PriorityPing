"""
ai_controller.py — /api/ai/* routes

Routes:
  GET  /api/ai/summary            — Fetch today's daily digest for a user
  POST /api/ai/summary/generate   — Trigger manual summary generation
  POST /api/ai/classify           — Manually classify a single message (debug/test)
"""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, date

from app.models.message import Classification
from app.models.user import User, Summary
from app.services.ai_service import classify_message, summarize_updates

router = APIRouter(prefix="/api/ai", tags=["ai"])


# ── Schemas ───────────────────────────────────────────────────────────────────
class ClassifyRequest(BaseModel):
    text: str


class SummaryOut(BaseModel):
    user_id: str
    date: str
    items: List[str]
    generated_at: str


# ── Routes ────────────────────────────────────────────────────────────────────
@router.get("/summary", response_model=Optional[SummaryOut])
async def get_summary(
    user_id: str = Query(..., description="User MongoDB ObjectId"),
    date_str: Optional[str] = Query(None, alias="date", description="YYYY-MM-DD, defaults to today"),
):
    """Fetch the AI daily digest for a user on a given date."""
    target_date = date_str or date.today().strftime("%Y-%m-%d")

    summary = await Summary.find_one(
        Summary.user_id == user_id,
        Summary.date == target_date,
    )

    if not summary:
        raise HTTPException(status_code=404, detail="No summary found for this date")

    return SummaryOut(
        user_id=summary.user_id,
        date=summary.date,
        items=summary.items,
        generated_at=summary.generated_at.isoformat(),
    )


@router.post("/summary/generate", response_model=SummaryOut)
async def generate_summary(
    user_id: str = Query(...),
    date_str: Optional[str] = Query(None, alias="date"),
):
    """
    Manually trigger daily summary generation for a user.
    Useful for testing without waiting for the 8 PM scheduler.
    """
    target_date = date_str or date.today().strftime("%Y-%m-%d")

    user = await User.get(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Get start-of-day timestamp
    d = datetime.strptime(target_date, "%Y-%m-%d")
    start_ts = int(d.timestamp())
    end_ts = start_ts + 86400

    query = {
        "priority": {"$in": ["high", "medium"]},
        "timestamp": {"$gte": start_ts, "$lt": end_ts},
    }
    if user.synced_groups:
        query["group_id"] = {"$in": user.synced_groups}

    classifications = await Classification.find(query).to_list()
    texts = [c.text for c in classifications if c.text]

    if not texts:
        raise HTTPException(status_code=404, detail="No important messages found for this date")

    bullets = await summarize_updates(texts)

    # Upsert summary
    existing = await Summary.find_one(
        Summary.user_id == user_id,
        Summary.date == target_date,
    )
    if existing:
        existing.items = bullets
        existing.generated_at = datetime.utcnow()
        await existing.save()
        summary = existing
    else:
        summary = Summary(
            user_id=user_id,
            date=target_date,
            items=bullets,
            generated_at=datetime.utcnow(),
        )
        await summary.insert()

    return SummaryOut(
        user_id=summary.user_id,
        date=summary.date,
        items=summary.items,
        generated_at=summary.generated_at.isoformat(),
    )


@router.post("/classify")
async def classify_single(payload: ClassifyRequest):
    """
    Debug endpoint: manually classify a single message text.
    Returns the raw classification result without saving to DB.
    """
    from app.services.keyword_service import prefilter
    pre = prefilter(payload.text)
    if pre["skip_ai"]:
        return pre["result"]
    result = await classify_message(
        text=payload.text,
        category_hint=pre["category_hint"],
        keywords_found=pre["keywords_found"],
    )
    return result
