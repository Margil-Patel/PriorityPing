"""
notification_service.py — Push notification delivery via Expo Push / FCM.

Uses Expo Push API which works for both Android (FCM) and iOS (APNs).
Falls back gracefully if no token or key is configured.
"""

import os
import httpx
from typing import Optional

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"


async def send_push_notification(
    expo_token: str,
    title: str,
    body: str,
    data: Optional[dict] = None,
) -> bool:
    """
    Send a push notification to an Expo-registered device.
    Returns True if successfully sent, False otherwise.
    """
    if not expo_token:
        return False

    payload = {
        "to": expo_token,
        "sound": "default",
        "title": title,
        "body": body,
        "data": data or {},
        "priority": "high",
        "channelId": "priority-alerts",
    }

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(
                EXPO_PUSH_URL,
                json=payload,
                headers={"Content-Type": "application/json"},
            )
            result = response.json()
            if response.status_code == 200:
                print(f"[Push] Notification sent: {title}")
                return True
            else:
                print(f"[Push] Failed: {result}")
                return False
    except Exception as e:
        print(f"[Push] Error sending notification: {e}")
        return False


async def notify_important_message(
    fcm_token: str,
    category: str,
    text: str,
    group_id: str,
) -> bool:
    """
    Send a push notification for a newly classified high-priority message.
    """
    # Format category to title-case for display
    category_label = category.replace("_", " ").title()
    title = f"🔔 {category_label} Alert"
    body = text[:150] + ("..." if len(text) > 150 else "")

    return await send_push_notification(
        expo_token=fcm_token,
        title=title,
        body=body,
        data={
            "type": "important_message",
            "category": category,
            "group_id": group_id,
        },
    )


async def notify_daily_summary(
    fcm_token: str,
    bullet_count: int,
) -> bool:
    """
    Send a push notification when the daily digest is ready.
    """
    return await send_push_notification(
        expo_token=fcm_token,
        title="📋 Daily Summary Ready",
        body=f"You have {bullet_count} important update{'s' if bullet_count != 1 else ''} today.",
        data={"type": "daily_summary"},
    )
