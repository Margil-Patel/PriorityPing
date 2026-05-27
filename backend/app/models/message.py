from beanie import Document, Link
from pydantic import Field
from typing import Optional, List
from datetime import datetime
from bson import ObjectId


class Message(Document):
    """Raw WhatsApp message as received from the WA service."""

    group_id: str          # WhatsApp JID of the group (ends with @g.us)
    sender: str            # Participant JID
    text: str              # Message text content
    timestamp: int         # Unix timestamp (seconds)
    message_id: str        # Unique WA message ID (key.id)
    is_processed: bool = False  # Set to True after classification
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "messages"
        indexes = [
            "group_id",
            "is_processed",
            "timestamp",
            [("group_id", 1), ("timestamp", -1)],
        ]


class Classification(Document):
    """AI classification result for a single message."""

    message_id: str        # References Message._id (as string)
    group_id: str
    text: str              # Copy of the message text for easy querying

    # AI output fields
    priority: str = "low"           # "high" | "medium" | "low"
    category: str = "other"         # "assignment" | "exam" | "meeting" | "announcement" | "urgent" | "other"
    urgency_score: float = 0.0      # 0.0 – 1.0
    deadline_detected: bool = False
    action_required: bool = False
    keywords_found: List[str] = []
    summary: Optional[str] = None   # Optional one-line summary by AI
    is_read: bool = False           # Track whether user has read this notification

    # Source tracking
    classified_by: str = "ai"       # "ai" | "keyword" | "mock"
    timestamp: int = 0
    classified_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "classifications"
        indexes = [
            "message_id",
            "priority",
            "category",
            [("priority", 1), ("classified_at", -1)],
            [("group_id", 1), ("priority", 1)],
        ]
