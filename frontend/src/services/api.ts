import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// ── Base URL ─────────────────────────────────────────────────────────────────
const isWeb = Platform.OS === 'web';

// Dynamically determine the backend and whatsapp service bases
const getBases = () => {
  if (isWeb && typeof window !== 'undefined' && window.location) {
    const hostname = window.location.hostname;
    // If the web page is loaded from a specific host/IP, use that host/IP for APIs as well
    return {
      backend: `http://${hostname}:8000`,
      wa: `http://${hostname}:3001`
    };
  }
  
  // For physical devices, use the host machine's active local IP
  const hostIp = '10.224.16.254';
  return {
    backend: `http://${hostIp}:8000`,
    wa: `http://${hostIp}:3001`
  };
};

const bases = getBases();
const BACKEND_BASE = bases.backend;
const WA_BASE = bases.wa;

const backendApi = axios.create({ baseURL: BACKEND_BASE, timeout: 15000 });
const waApi = axios.create({ baseURL: WA_BASE, timeout: 15000 });

// ── Types ─────────────────────────────────────────────────────────────────────
export interface MessageClassification {
  id: string;
  message_id: string;
  group_id: string;
  text: string;
  priority: 'high' | 'medium' | 'low';
  category: string;
  urgency_score: number;
  deadline_detected: boolean;
  action_required: boolean;
  keywords_found: string[];
  summary: string | null;
  classified_by: string;
  timestamp: number;
  classified_at: string;
}

export interface User {
  id: string;
  phone: string;
  name: string | null;
  fcm_token: string | null;
  synced_groups: string[];
  preferences: Record<string, boolean>;
  created_at: string;
  last_active: string;
}

export interface WAGroup {
  id: string;
  name: string;
  participantCount: number;
  description: string;
}

export interface DailySummary {
  user_id: string;
  date: string;
  items: string[];
  generated_at: string;
}

// ── User API ──────────────────────────────────────────────────────────────────
export const userApi = {
  register: (phone: string, name?: string, fcm_token?: string) =>
    backendApi.post<User>('/api/users/register', { phone, name, fcm_token }),

  getProfile: (userId: string) =>
    backendApi.get<User>(`/api/users/${userId}`),

  updatePreferences: (userId: string, preferences: Record<string, boolean>) =>
    backendApi.put<User>(`/api/users/${userId}/preferences`, { preferences }),

  updateGroups: (userId: string, group_ids: string[]) =>
    backendApi.put<User>(`/api/users/${userId}/groups`, { group_ids }),

  updateFCMToken: (userId: string, fcm_token: string) =>
    backendApi.put<User>(`/api/users/${userId}/fcm-token`, { fcm_token }),
};

// ── Messages API ──────────────────────────────────────────────────────────────
export const messagesApi = {
  getImportant: (params?: {
    priority?: string;
    category?: string;
    group_id?: string;
    limit?: number;
    skip?: number;
  }) => backendApi.get<MessageClassification[]>('/api/messages/important', { params }),

  getStats: () => backendApi.get('/api/messages/stats'),
};

// ── AI API ────────────────────────────────────────────────────────────────────
export const aiApi = {
  getSummary: (userId: string, date?: string) =>
    backendApi.get<DailySummary>('/api/ai/summary', {
      params: { user_id: userId, date },
    }),

  generateSummary: (userId: string, date?: string) =>
    backendApi.post<DailySummary>('/api/ai/summary/generate', null, {
      params: { user_id: userId, date },
    }),

  classifyText: (text: string) =>
    backendApi.post('/api/ai/classify', { text }),
};

// ── WhatsApp Service API ──────────────────────────────────────────────────────
export const waApi_ = {
  getStatus: () => waApi.get('/status'),

  getQR: () => waApi.get<{ status: string; qr?: string; qrDataUrl?: string }>('/qr'),

  connect: () => waApi.post('/connect'),

  listGroups: () => waApi.get<{ count: number; groups: WAGroup[] }>('/groups'),

  selectGroups: (group_ids: string[]) =>
    waApi.post('/groups/select', { group_ids }),
};

// ── Local storage helpers ─────────────────────────────────────────────────────
export const storage = {
  getUserId: () => AsyncStorage.getItem('user_id'),
  setUserId: (id: string) => AsyncStorage.setItem('user_id', id),
  getPhone: () => AsyncStorage.getItem('phone'),
  setPhone: (phone: string) => AsyncStorage.setItem('phone', phone),
  clear: () => AsyncStorage.clear(),
};

export { BACKEND_BASE, WA_BASE };
