import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import axios from 'axios';
import QRCode from 'qrcode';
import pino from 'pino';
import path from 'path';
import { fileURLToPath } from 'url';

import { SessionState, SessionStatus } from '../models/Session.js';
import { RawMessage } from '../models/RawMessage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = path.join(__dirname, '../../auth_info');
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

const logger = pino({ level: 'silent' }); // silence Baileys internal logs

// ── Singleton session state ───────────────────────────────────────────────────
export const session = new SessionState();
let sock = null;
let groups = {}; // { jid: { id, name, participantCount } }

// ── Forward message to FastAPI backend ───────────────────────────────────────
async function forwardToBackend(rawMessage) {
  try {
    await axios.post(`${BACKEND_URL}/api/messages/ingest`, rawMessage.toJSON(), {
      timeout: 5000,
    });
    console.log(`[WA] Forwarded message from ${rawMessage.group_id}`);
  } catch (err) {
    console.error(`[WA] Failed to forward message: ${err.message}`);
  }
}

// ── Main connect function ─────────────────────────────────────────────────────
export async function connectToWhatsApp() {
  if (sock && (session.status === SessionStatus.CONNECTED || session.status === SessionStatus.CONNECTING)) {
    console.log(`[WA] Already connected or connection in progress. Status: ${session.status}`);
    return;
  }

  session.status = SessionStatus.CONNECTING;
  console.log('[WA] Starting Baileys connection...');

  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  
  let version = [6, 33, 0]; // Default stable fallback version
  try {
    const latest = await Promise.race([
      fetchLatestBaileysVersion(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout fetching Baileys version')), 3000))
    ]);
    version = latest.version;
    console.log(`[WA] Using latest Baileys version: ${version.join('.')}`);
  } catch (err) {
    console.log(`[WA] Using fallback Baileys version: ${version.join('.')}. Reason: ${err.message}`);
  }

  sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: true,
    browser: ['PriorityPing', 'Chrome', '1.0.0'],
  });

  // ── Credentials update ─────────────────────────────────────────────────────
  sock.ev.on('creds.update', saveCreds);

  // ── Connection state changes ───────────────────────────────────────────────
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log('[WA] QR code generated — scan with WhatsApp');
      try {
        const qrDataUrl = await QRCode.toDataURL(qr);
        session.setQR(qr, qrDataUrl);
      } catch (e) {
        console.error('[WA] QR generation error:', e.message);
      }
    }

    if (connection === 'close') {
      const reason = new Boom(lastDisconnect?.error)?.output?.statusCode;
      console.log(`[WA] Connection closed. Reason: ${reason}`);
      session.setDisconnected();

      const shouldReconnect = reason !== DisconnectReason.loggedOut;
      if (shouldReconnect) {
        console.log('[WA] Reconnecting in 3s...');
        setTimeout(connectToWhatsApp, 3000);
      } else {
        console.log('[WA] Logged out — manual QR scan required');
      }
    }

    if (connection === 'open') {
      const user = sock.user;
      session.setConnected({ id: user.id, name: user.name });
      console.log(`[WA] ✅ Connected as ${user.name} (${user.id})`);

      // Sync group list on connect
      await syncGroups();
    }
  });

  // ── Incoming messages ─────────────────────────────────────────────────────
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    console.log(`[WA] Received messages.upsert event! type="${type}" count=${messages?.length}`);

    for (const msg of messages) {
      // Skip messages sent by ourselves (Commented out for testing/demo purposes so you can send messages yourself!)
      // if (msg.key.fromMe) continue;
      // Skip non-group messages
      if (!msg.key.remoteJid?.endsWith('@g.us')) continue;

      const raw = RawMessage.fromBaileys(msg);
      if (!raw.isValid()) continue;

      await forwardToBackend(raw);
    }
  });

  // ── Group updates ─────────────────────────────────────────────────────────
  sock.ev.on('groups.update', async () => {
    await syncGroups();
  });
}

// ── Sync group metadata ───────────────────────────────────────────────────────
async function syncGroups() {
  if (!sock) return;
  try {
    const allGroups = await sock.groupFetchAllParticipating();
    groups = {};
    for (const [jid, meta] of Object.entries(allGroups)) {
      groups[jid] = {
        id: jid,
        name: meta.subject,
        participantCount: meta.participants?.length || 0,
        description: meta.desc || '',
      };
    }
    console.log(`[WA] Synced ${Object.keys(groups).length} groups`);
  } catch (err) {
    console.error('[WA] Group sync error:', err.message);
  }
}

// ── Exported getters ──────────────────────────────────────────────────────────
export function getGroups() {
  return Object.values(groups);
}

export function getSocket() {
  return sock;
}
