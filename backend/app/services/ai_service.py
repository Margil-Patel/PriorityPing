"""
ai_service.py — OpenAI classification and summarization.

Two public functions:
  - classify_message(text, category_hint, keywords_found) → dict
  - summarize_updates(items: list[str]) → list[str]

Falls back to keyword-only result if OPENAI_API_KEY is not set.
"""

import os
import json
from typing import Optional
from openai import AsyncOpenAI

_client: Optional[AsyncOpenAI] = None


def _get_client() -> Optional[AsyncOpenAI]:
    global _client
    if _client is None:
        use_ollama = os.getenv("USE_OLLAMA", "false").lower() == "true"
        if use_ollama:
            base_url = os.getenv("OLLAMA_BASE_URL", "http://host.docker.internal:11434/v1")
            _client = AsyncOpenAI(base_url=base_url, api_key="ollama")
        else:
            api_key = os.getenv("OPENAI_API_KEY", "")
            if not api_key or api_key.startswith("sk-your"):
                return None
            _client = AsyncOpenAI(api_key=api_key)
    return _client


# ── Classification Prompt ─────────────────────────────────────────────────────
CLASSIFY_SYSTEM = """You are an AI assistant for a college student WhatsApp group monitoring app.
Your job is to classify incoming group messages by importance.

Respond ONLY with a valid JSON object — no markdown, no explanation.

JSON schema:
{
  "priority": "high" | "medium" | "low",
  "category": "assignment" | "exam" | "meeting" | "announcement" | "urgent" | "fees" | "placements" | "events" | "spam" | "other",
  "urgency_score": <float 0.0-1.0>,
  "deadline_detected": <true|false>,
  "action_required": <true|false>,
  "summary": "<one sentence summary, or null>"
}

Rules:
- "high": deadlines, cancellations, urgent notices, exam schedules, mandatory attendance
- "medium": general academic updates, meeting announcements, fee reminders
- "low": casual chat, greetings, memes, forwards, irrelevant conversation
- "spam": emoji-only, good morning, promotions
"""


async def classify_message(
    text: str,
    category_hint: str = "",
    keywords_found: list = [],
) -> dict:
    """
    Classify a message using OpenAI gpt-4o-mini or local Ollama.
    Falls back to a keyword-based mock if no API key or local model is configured.
    """
    client = _get_client()

    if client is None:
        # ── Mock fallback (no API key / Ollama) ─────────────────────────────
        return _mock_classify(text, category_hint, keywords_found)

    hint_str = f"\nKeyword hint: category='{category_hint}', keywords={keywords_found}" if category_hint else ""
    user_prompt = f"Message text:\n\"\"\"\n{text}\n\"\"\"{hint_str}"

    use_ollama = os.getenv("USE_OLLAMA", "false").lower() == "true"
    model = os.getenv("OLLAMA_MODEL", "qwen2.5:7b") if use_ollama else "gpt-4o-mini"

    try:
        response = await client.chat.completions.create(
            model=model,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": CLASSIFY_SYSTEM},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.1,
            max_tokens=256,
        )
        raw = response.choices[0].message.content
        result = json.loads(raw)
        result["classified_by"] = "ai"
        result["keywords_found"] = keywords_found
        return result

    except Exception as e:
        print(f"[AI] Classification error: {e}")
        return _mock_classify(text, category_hint, keywords_found)


# ── Summarization ─────────────────────────────────────────────────────────────
SUMMARIZE_SYSTEM = """You are a smart assistant helping a college student catch up on their day.
Given a list of important WhatsApp group updates, produce a concise daily digest.

Output ONLY a JSON array of 3-5 bullet-point strings (short, actionable, clear).
Example: ["📚 DBMS assignment due tomorrow at 11:59 PM", "🚫 AI lecture cancelled today", "📅 Seminar rescheduled to Friday 2 PM"]
"""


async def summarize_updates(items: list[str]) -> list[str]:
    """
    Generate a daily digest from a list of high-priority message texts.
    Returns a list of bullet-point strings.
    """
    client = _get_client()

    if not items:
        return []

    if client is None:
        # Mock: just return the first 5 items truncated
        return [f"• {item[:80]}{'...' if len(item) > 80 else ''}" for item in items[:5]]

    context = "\n".join([f"- {item}" for item in items])
    use_ollama = os.getenv("USE_OLLAMA", "false").lower() == "true"
    model = os.getenv("OLLAMA_MODEL", "qwen2.5:7b") if use_ollama else "gpt-4o"

    try:
        response = await client.chat.completions.create(
            model=model,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": SUMMARIZE_SYSTEM},
                {"role": "user", "content": f"Today's important updates:\n{context}"},
            ],
            temperature=0.3,
            max_tokens=512,
        )
        raw = response.choices[0].message.content
        data = json.loads(raw)
        # Handle both {"items": [...]} and direct array
        if isinstance(data, list):
            return data
        return data.get("items", data.get("bullets", []))
    except Exception as e:
        print(f"[AI] Summarization error: {e}")
        return [f"• {item[:80]}" for item in items[:5]]


# ── Mock Classifier ───────────────────────────────────────────────────────────
def _mock_classify(text: str, category_hint: str, keywords_found: list) -> dict:
    """Keyword-based fallback classification (no API key required)."""
    if category_hint in ("assignment", "exam"):
        priority = "high"
        urgency_score = 0.85
        deadline_detected = True
        action_required = True
    elif category_hint in ("meeting", "announcement", "fees", "placements"):
        priority = "medium"
        urgency_score = 0.55
        deadline_detected = False
        action_required = True
    elif category_hint == "urgent":
        priority = "high"
        urgency_score = 0.9
        deadline_detected = False
        action_required = True
    else:
        priority = "low"
        urgency_score = 0.1
        deadline_detected = False
        action_required = False

    category = category_hint or "other"
    return {
        "priority": priority,
        "category": category,
        "urgency_score": urgency_score,
        "deadline_detected": deadline_detected,
        "action_required": action_required,
        "keywords_found": keywords_found,
        "summary": None,
        "classified_by": "mock",
    }
