from beanie import Document
from pydantic import Field
from typing import Optional, List, Dict, Any
from datetime import datetime


class UserPreferences(dict):
    """Category filter toggles — extend as needed."""
    pass


class User(Document):
    """Application user profile."""

    phone: str                          # Unique phone number (E.164 format)
    name: Optional[str] = None
    fcm_token: Optional[str] = None     # Expo Push / FCM token for notifications
    synced_groups: List[str] = []       # List of WA group JIDs the user monitors
    preferences: Dict[str, bool] = Field(
        default_factory=lambda: {
            "assignments": True,
            "exams": True,
            "meetings": True,
            "announcements": True,
            "placements": True,
            "fees": True,
            "events": True,
            "urgent": True,
        }
    )
    created_at: datetime = Field(default_factory=datetime.utcnow)
    last_active: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "users"
        indexes = [
            [("phone", 1)],  # unique index enforced at application level
        ]


class Summary(Document):
    """AI-generated daily digest for a user."""

    user_id: str                  # References User._id as string
    date: str                     # YYYY-MM-DD
    items: List[str] = []         # Bullet-point strings from GPT-4o
    raw_context: Optional[str] = None   # The prompt context sent to OpenAI
    generated_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "summaries"
        indexes = [
            [("user_id", 1), ("date", -1)],
        ]
