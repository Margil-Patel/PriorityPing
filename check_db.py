import asyncio
import os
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
    # Use environment MONGO_URI or default to docker host 'mongo'
    mongo_uri = os.getenv("MONGO_URI", "mongodb://mongo:27017/priorityping")
    client = AsyncIOMotorClient(mongo_uri)
    db = client.get_default_database()
    await init_beanie(database=db, document_models=[User, Classification])
    
    print("\n--- Users registered in MongoDB ---")
    users = await User.find_all().to_list()
    if not users:
        print("No users found!")
    for u in users:
        print(f"ID: {u.id} | Phone: {u.phone} | Name: {u.name} | Synced Groups: {u.synced_groups}")
        
    print("\n--- Message Classifications in MongoDB ---")
    classifications = await Classification.find_all().to_list()
    if not classifications:
        print("No classifications found!")
    for c in classifications:
        print(f"[{c.priority.upper()} - {c.category.upper()}] Group: {c.group_id} | Text: {c.text[:60]}...")
        
    client.close()

if __name__ == "__main__":
    asyncio.run(main())
