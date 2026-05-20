import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import { connectToWhatsApp, session } from './controllers/WASessionController.js';
import {
  listGroups,
  selectGroups,
  getSelectedGroups,
} from './controllers/GroupSyncController.js';

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Routes ────────────────────────────────────────────────────────────────────

/**
 * GET /health
 * Health-check endpoint
 */
app.get('/health', (req, res) => {
  res.json({ service: 'priorityping-whatsapp', status: 'ok' });
});

/**
 * GET /status
 * Returns the current WhatsApp connection status and user info
 */
app.get('/status', (req, res) => {
  res.json(session.toJSON());
});

/**
 * GET /qr
 * Returns the current QR code (as raw string and as a data URL image)
 * The mobile app polls this until status changes to 'connected'
 */
app.get('/qr', (req, res) => {
  const s = session.toJSON();
  if (s.status === 'connected') {
    return res.json({ status: 'connected', user: s.user });
  }
  if (!s.qr) {
    return res.status(404).json({ error: 'QR not ready yet', status: s.status });
  }
  res.json({
    status: s.status,
    qr: s.qr,
    qrDataUrl: s.qrDataUrl,
  });
});

/**
 * POST /connect
 * Initiates the Baileys socket connection (idempotent)
 */
app.post('/connect', async (req, res) => {
  try {
    await connectToWhatsApp();
    res.json({ message: 'Connection initiated', status: session.status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /groups
 * List all synced WhatsApp groups
 */
app.get('/groups', listGroups);

/**
 * POST /groups/select
 * Save the groups the user wants to monitor
 */
app.post('/groups/select', selectGroups);

/**
 * GET /groups/selected
 * Return the currently selected group JIDs
 */
app.get('/groups/selected', getSelectedGroups);

// ── Start server & auto-connect ───────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🟢 PriorityPing WhatsApp Service`);
  console.log(`   Listening on http://localhost:${PORT}`);
  console.log(`   Backend URL: ${process.env.BACKEND_URL || 'http://localhost:8000'}\n`);

  // Auto-start WhatsApp connection on service start
  connectToWhatsApp().catch(console.error);
});

export default app;
