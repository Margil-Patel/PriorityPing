from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie
from app.models.message import Message, Classification
from app.models.user import User, Summary
import os

client: AsyncIOMotorClient = None


async def connect_db():
    """Initialize Motor client and Beanie ODM."""
    global client
    mongo_uri = os.getenv("MONGO_URI", "mongodb://localhost:27017/priorityping")
    client = AsyncIOMotorClient(mongo_uri)
    db = client.get_default_database()

    await init_beanie(
        database=db,
        document_models=[Message, Classification, User, Summary],
    )
    print(f"[OK] Connected to MongoDB: {mongo_uri}")


async def close_db():
    """Close the Motor client on shutdown."""
    global client
    if client:
        client.close()
        print("[Closed] MongoDB connection closed")
