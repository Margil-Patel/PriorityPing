/**
 * RawMessage model — shape of a message extracted from Baileys before
 * being forwarded to the FastAPI backend.
 */
export class RawMessage {
  /**
   * @param {object} params
   * @param {string} params.group_id    - WhatsApp JID of the group (ends with @g.us)
   * @param {string} params.sender      - Participant JID who sent the message
   * @param {string} params.text        - Extracted text content of the message
   * @param {number} params.timestamp   - Unix timestamp (seconds)
   * @param {string} params.message_id  - Unique WA message ID
   */
  constructor({ group_id, sender, text, timestamp, message_id }) {
    this.group_id = group_id;
    this.sender = sender;
    this.text = text;
    this.timestamp = timestamp;
    this.message_id = message_id;
  }

  /**
   * Factory method — build from a raw Baileys messages.upsert message object
   */
  static fromBaileys(msg) {
    const jid = msg.key.remoteJid;
    const sender = msg.key.participant || msg.key.remoteJid;
    const text =
      msg.message?.conversation ||
      msg.message?.extendedTextMessage?.text ||
      msg.message?.imageMessage?.caption ||
      msg.message?.videoMessage?.caption ||
      '';

    return new RawMessage({
      group_id: jid,
      sender,
      text,
      timestamp: msg.messageTimestamp,
      message_id: msg.key.id,
    });
  }

  isValid() {
    // Only forward non-empty text messages from group chats
    return (
      this.group_id?.endsWith('@g.us') &&
      typeof this.text === 'string' &&
      this.text.trim().length > 0
    );
  }

  toJSON() {
    return {
      group_id: this.group_id,
      sender: this.sender,
      text: this.text,
      timestamp: this.timestamp,
      message_id: this.message_id,
    };
  }
}
