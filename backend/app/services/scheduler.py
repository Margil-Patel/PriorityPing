"""
scheduler.py — APScheduler background jobs.

Jobs:
  1. Daily Summary (8:00 PM) — Fetches all today's high-priority messages
     for each user, generates an AI digest, and sends a push notification.
"""

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from datetime import datetime, date

from app.models.message import Classification
from app.models.user import User, Summary
from app.services.ai_service import summarize_updates
from app.services.notification_service import notify_daily_summary

scheduler = AsyncIOScheduler()


async def generate_daily_summaries():
    """
    Nightly job: generate an AI digest for every registered user.
    Runs at 8:00 PM daily.
    """
    today_str = date.today().strftime("%Y-%m-%d")
    print(f"[Scheduler] Generating daily summaries for {today_str}...")

    users = await User.find_all().to_list()
    for user in users:
        try:
            # Skip if summary already generated today
            existing = await Summary.find_one(
                Summary.user_id == str(user.id),
                Summary.date == today_str,
            )
            if existing:
                continue

            # Get today's high/medium priority classifications for user's groups
            start_ts = int(datetime(
                datetime.today().year,
                datetime.today().month,
                datetime.today().day,
                0, 0, 0
            ).timestamp())

            query = {
                "priority": {"$in": ["high", "medium"]},
                "timestamp": {"$gte": start_ts},
            }
            if user.synced_groups:
                query["group_id"] = {"$in": user.synced_groups}

            classifications = await Classification.find(query).to_list()
            if not classifications:
                continue

            texts = [c.text for c in classifications if c.text]
            bullets = await summarize_updates(texts)

            # Save Summary document
            summary = Summary(
                user_id=str(user.id),
                date=today_str,
                items=bullets,
                generated_at=datetime.utcnow(),
            )
            await summary.insert()

            # Push notification
            if user.fcm_token:
                await notify_daily_summary(user.fcm_token, len(bullets))

            print(f"[Scheduler] Summary generated for user {user.phone}: {len(bullets)} bullets")

        except Exception as e:
            print(f"[Scheduler] Error generating summary for {user.phone}: {e}")

    print("[Scheduler] Daily summary job complete")


def start_scheduler():
    """Register all scheduled jobs and start the scheduler."""
    scheduler.add_job(
        generate_daily_summaries,
        trigger=CronTrigger(hour=20, minute=0),  # 8:00 PM daily
        id="daily_summaries",
        replace_existing=True,
        misfire_grace_time=3600,
    )
    scheduler.start()
    print("[OK] APScheduler started — daily summary job at 20:00")


def stop_scheduler():
    """Gracefully stop the scheduler."""
    scheduler.shutdown(wait=False)
    print("[Closed] APScheduler stopped")
