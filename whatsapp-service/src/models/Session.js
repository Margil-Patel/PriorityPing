/**
 * Session model — represents the WhatsApp auth state metadata
 * (The actual Baileys auth files are stored on disk in auth_info/)
 */
export const SessionStatus = {
  DISCONNECTED: 'disconnected',
  CONNECTING: 'connecting',
  QR_READY: 'qr_ready',
  CONNECTED: 'connected',
};

export class SessionState {
  constructor() {
    this.status = SessionStatus.DISCONNECTED;
    this.qr = null;          // base64 QR string
    this.qrDataUrl = null;   // data:image/png;base64,...
    this.user = null;        // { id, name } once connected
    this.connectedAt = null;
  }

  setQR(qr, qrDataUrl) {
    this.status = SessionStatus.QR_READY;
    this.qr = qr;
    this.qrDataUrl = qrDataUrl;
  }

  setConnected(user) {
    this.status = SessionStatus.CONNECTED;
    this.qr = null;
    this.qrDataUrl = null;
    this.user = user;
    this.connectedAt = new Date().toISOString();
  }

  setDisconnected() {
    this.status = SessionStatus.DISCONNECTED;
    this.qr = null;
    this.qrDataUrl = null;
    this.user = null;
    this.connectedAt = null;
  }

  toJSON() {
    return {
      status: this.status,
      qr: this.qr,
      qrDataUrl: this.qrDataUrl,
      user: this.user,
      connectedAt: this.connectedAt,
    };
  }
}
