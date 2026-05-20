import { getGroups, getSocket, session } from './WASessionController.js';
import { SessionStatus } from '../models/Session.js';

/**
 * GroupSyncController
 * Handles listing and saving selected WhatsApp groups for monitoring.
 */

// In-memory set of user-selected group JIDs
const selectedGroups = new Set();

/**
 * GET /groups
 * Returns all currently synced WA group metadata.
 */
export async function listGroups(req, res) {
  if (session.status !== SessionStatus.CONNECTED) {
    return res.status(503).json({
      error: 'WhatsApp not connected',
      status: session.status,
    });
  }

  const groups = getGroups();
  return res.json({
    count: groups.length,
    groups,
  });
}

/**
 * POST /groups/select
 * Body: { group_ids: ["123@g.us", "456@g.us"] }
 * Saves the user-selected groups to monitor.
 */
export async function selectGroups(req, res) {
  const { group_ids } = req.body;
  if (!Array.isArray(group_ids)) {
    return res.status(400).json({ error: 'group_ids must be an array' });
  }

  selectedGroups.clear();
  group_ids.forEach((id) => selectedGroups.add(id));

  console.log(`[Groups] Monitoring ${selectedGroups.size} groups`);
  return res.json({
    message: 'Groups selection saved',
    selected: Array.from(selectedGroups),
  });
}

/**
 * GET /groups/selected
 * Returns the currently selected group JIDs.
 */
export async function getSelectedGroups(req, res) {
  return res.json({
    selected: Array.from(selectedGroups),
  });
}

/**
 * Check if a given group JID is in the selected monitoring set.
 * Used by WASessionController before forwarding messages.
 * If no groups are selected yet, ALL groups are monitored by default.
 */
export function isGroupMonitored(jid) {
  if (selectedGroups.size === 0) return true; // monitor all by default
  return selectedGroups.has(jid);
}
