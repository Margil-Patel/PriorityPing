# PriorityPing

PriorityPing is an AI-powered WhatsApp message filtering system. It connects to WhatsApp Web, analyzes group messages using OpenAI, and pushes important alerts (assignments, exams, urgent notices) to a React Native mobile app.

## Architecture

The project consists of 3 independent services:
1. **WhatsApp Service (`/whatsapp-service`)**: Node.js app using `@whiskeysockets/baileys` to listen to WhatsApp group messages.
2. **Backend (`/backend`)**: FastAPI (Python) service that uses OpenAI (`gpt-4o-mini`) for classification, MongoDB for storage, and Expo Push for notifications.
3. **Frontend (`/frontend`)**: React Native app (Expo) for users to view their filtered feed and manage preferences.

## Prerequisites

1. **Docker & Docker Compose** (to run the backend and WA service).
2. **Node.js 18+** & **npm** (for the Expo frontend).
3. **Expo Go** app installed on your physical iOS/Android device.

## Setup Instructions

### 1. Environment Variables

Create `.env` files for the backend and whatsapp services:

**`backend/.env`**
```
OPENAI_API_KEY=sk-your-openai-api-key-here
MONGO_URI=mongodb://mongo:27017/priorityping
FCM_SERVER_KEY=your-fcm-server-key-here
```

**`whatsapp-service/.env`**
```
BACKEND_URL=http://backend:8000
PORT=3001
```

*(Note: If you don't provide an OpenAI API key, the backend will gracefully fall back to a mock keyword-based classifier so the app still functions for testing!)*

### 2. Start the Backend & WhatsApp Services

From the root directory, run:
```bash
docker-compose up -d --build
```
This will start:
- **MongoDB** on port 27017
- **FastAPI Backend** on port 8000
- **WhatsApp Service** on port 3001

### 3. Start the Frontend App

Open a new terminal, navigate to the frontend directory, install dependencies, and start Expo:
```bash
cd frontend
npm install
npx expo start
```

### 4. Connect WhatsApp & Test

1. Scan the Expo QR code using the **Expo Go** app on your phone.
2. In the PriorityPing app, enter your phone number to register.
3. The app will fetch a WhatsApp QR code from the Node.js service. **Scan this QR code with the WhatsApp app** on your phone (Linked Devices).
4. Select the groups you want to monitor.
5. Send a message in one of those groups (e.g., "The DBMS assignment is due tomorrow at 5 PM").
6. You should receive a push notification, and the message will appear in your PriorityPing dashboard!

## Troubleshooting

- **WhatsApp QR not showing:** Ensure `docker-compose up` is running without errors. Check the logs: `docker-compose logs whatsapp-service`.
- **API calls failing from phone:** If testing on a physical device, change `BACKEND_BASE` and `WA_BASE` in `frontend/src/services/api.ts` to your computer's local IP address (e.g., `http://192.168.1.5:8000`) instead of `localhost`.
