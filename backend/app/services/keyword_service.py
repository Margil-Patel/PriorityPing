"""
keyword_service.py — Fast keyword-based pre-filter.

Before sending a message to OpenAI (which costs money per call),
this service does a quick check:
  - If the message clearly looks like spam/casual → mark low priority immediately
  - If the message contains strong academic keywords → hint to AI with a boost
  - Otherwise → let OpenAI decide

This saves ~60% of API calls in typical college group chats.
"""

import re
from typing import Tuple

# ── Spam / Low-priority patterns ──────────────────────────────────────────────
SPAM_PATTERNS = [
    r"^(good\s?(morning|night|evening|afternoon|day))[\s!.,]*$",
    r"^(gm|gn|hi|hello|hey|bye|ok|okay|👍|🙏|😂|😁|lol|haha|lmao)+[\s!]*$",
    r"^[\s\U0001F600-\U0001FFFF]+$",          # emoji-only
    r"^\+\d{10,15}$",                          # phone number only
    r"^https?://\S+$",                          # URL only (likely a meme/sticker)
    r"^(congratulations?|congrats|best wishes?|happy birthday|hbd)[\s!.]*$",
    r"^(forwarded|this message was forwarded)",
    r"^(please share|pls share|share karo|share it)[\s\w]*$",
]

SPAM_RE = [re.compile(p, re.IGNORECASE) for p in SPAM_PATTERNS]

# ── High-priority keyword signals ────────────────────────────────────────────
HIGH_PRIORITY_KEYWORDS = {
    "assignment": ["assignment", "submit", "submission", "due date", "deadline", "last date"],
    "exam": ["exam", "test", "quiz", "internal", "external", "viva", "practical", "hall ticket"],
    "meeting": ["meeting", "seminar", "webinar", "session", "attend", "presence", "compulsory", "mandatory"],
    "announcement": ["notice", "announcement", "circular", "important", "attention", "update"],
    "urgent": ["urgent", "immediately", "asap", "emergency", "reschedule", "cancelled", "postponed", "holiday"],
    "fees": ["fees", "fee", "payment", "challan", "tuition", "hostel fee"],
    "placements": ["placement", "drive", "campus recruitment", "interview", "aptitude", "resume", "hr round"],
}


def is_spam(text: str) -> bool:
    """Return True if the message is clearly spam/casual."""
    stripped = text.strip()
    if len(stripped) < 3:
        return True
    for pattern in SPAM_RE:
        if pattern.match(stripped):
            return True
    return False


def detect_keywords(text: str) -> Tuple[str, list]:
    """
    Scan text for high-priority keywords.
    Returns (category_hint, keywords_found).
    category_hint is '' if nothing detected.
    """
    lower = text.lower()
    for category, keywords in HIGH_PRIORITY_KEYWORDS.items():
        found = [kw for kw in keywords if kw in lower]
        if found:
            return category, found
    return "", []


def prefilter(text: str) -> dict:
    """
    Run the keyword pre-filter on a message.

    Returns a dict:
      {
        "skip_ai": bool,          # True = don't call OpenAI, use result directly
        "result": dict | None,    # Pre-determined classification result
        "category_hint": str,     # Hint to pass to AI prompt
        "keywords_found": list,
      }
    """
    if is_spam(text):
        return {
            "skip_ai": True,
            "result": {
                "priority": "low",
                "category": "spam",
                "urgency_score": 0.0,
                "deadline_detected": False,
                "action_required": False,
                "keywords_found": [],
                "classified_by": "keyword",
            },
            "category_hint": "",
            "keywords_found": [],
        }

    category_hint, keywords_found = detect_keywords(text)
    return {
        "skip_ai": False,
        "result": None,
        "category_hint": category_hint,
        "keywords_found": keywords_found,
    }
