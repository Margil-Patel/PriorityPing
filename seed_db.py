import asyncio
import os
import time
from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie, Document
from typing import Optional, List
from datetime import datetime

class User(Document):
    phone: str
    name: Optional[str] = None
    fcm_token: Optional[str] = None
    synced_groups: List[str] = []
    created_at: datetime = datetime.utcnow()
    last_active: datetime = datetime.utcnow()

    class Settings:
        name = "User"

class Classification(Document):
    message_id: str
    group_id: str
    text: str
    priority: str
    category: str
    urgency_score: float = 0.0
    deadline_detected: bool = False
    action_required: bool = False
    keywords_found: List[str] = []
    summary: Optional[str] = None
    classified_by: str = "ai"
    timestamp: int
    classified_at: datetime = datetime.utcnow()

    class Settings:
        name = "Classification"

async def main():
    mongo_uri = os.getenv("MONGO_URI", "mongodb://mongo:27017/priorityping")
    client = AsyncIOMotorClient(mongo_uri)
    db = client.get_default_database()
    await init_beanie(database=db, document_models=[User, Classification])

    print("Cleaning old test data...")
    await Classification.find_all().delete()
    
    current_time = int(time.time())

    mock_messages = [
        Classification(
            message_id="mock_msg_001",
            group_id="test_group_123",
            text="NOTICE: The Database Management Systems (DBMS) End-Sem Exam has been rescheduled from May 25th to June 2nd, 2026, due to scheduling conflicts. Timing remains 9:30 AM - 12:30 PM. Venue: Hall 4A. - Department of CSE",
            priority="high",
            category="exam",
            urgency_score=0.9,
            deadline_detected=True,
            action_required=False,
            keywords_found=["DBMS", "exam", "rescheduled"],
            summary="DBMS end-sem exam rescheduled to June 2nd, 2026, at 9:30 AM in Hall 4A.",
            classified_by="ai",
            timestamp=current_time - 3600 # 1 hour ago
        ),
        Classification(
            message_id="mock_msg_002",
            group_id="test_group_123",
            text="Hello everyone, please note that Lab Assignment 4 for Software Engineering is due tonight at 11:59 PM. Submissions must be uploaded to the LMS portal in PDF format. Late submissions will attract a 10% penalty per day. - Prof. Sarah",
            priority="medium",
            category="assignment",
            urgency_score=0.7,
            deadline_detected=True,
            action_required=True,
            keywords_found=["assignment", "Software Engineering"],
            summary="Software Engineering Lab Assignment 4 due tonight at 11:59 PM on LMS.",
            classified_by="ai",
            timestamp=current_time - 7200 # 2 hours ago
        ),
        Classification(
            message_id="mock_msg_003",
            group_id="test_group_123",
            text="URGENT: Pre-placement talk by Google for the SWE Intern role is scheduled for tomorrow at 2:00 PM in the Auditorium. Attendance is mandatory for all registered students. Please dress in business formals and bring a hard copy of your resume.",
            priority="high",
            category="placements",
            urgency_score=0.95,
            deadline_detected=False,
            action_required=True,
            keywords_found=["Google", "placement", "intern"],
            summary="Mandatory Google SWE Intern pre-placement talk tomorrow at 2:00 PM in the Auditorium; bring resume and dress in business formals.",
            classified_by="ai",
            timestamp=current_time - 1800 # 30 mins ago
        )
    ]

    print("Inserting mock classifications...")
    for msg in mock_messages:
        await msg.insert()
        print(f"Inserted {msg.category} message: {msg.text[:50]}...")

    print("[OK] Seeding successfully completed!")
    client.close()

if __name__ == "__main__":
    asyncio.run(main())
