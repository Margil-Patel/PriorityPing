import { create } from 'zustand';
import { MessageClassification, DailySummary, messagesApi, aiApi } from '../services/api';

type FilterType = 'all' | 'high' | 'medium' | 'low' | 'unread' | 'deadlines' | 'urgent';

interface MessageStore {
  messages: MessageClassification[];
  summary: DailySummary | null;
  filter: FilterType;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  lastFetched: Date | null;
  hasNewMessages: boolean;

  // Actions
  fetchMessages: (priority?: string) => Promise<void>;
  silentFetch: () => Promise<boolean>; // returns true if new messages arrived
  fetchSummary: (userId: string) => Promise<void>;
  generateSummary: (userId: string) => Promise<void>;
  setFilter: (filter: FilterType) => void;
  refresh: () => Promise<void>;
  clearNewMessageFlag: () => void;

  // Computed helpers
  filteredMessages: () => MessageClassification[];
}

export const useMessageStore = create<MessageStore>((set, get) => ({
  messages: [],
  summary: null,
  filter: 'all',
  isLoading: false,
  isRefreshing: false,
  error: null,
  lastFetched: null,
  hasNewMessages: false,

  fetchMessages: async (priority) => {
    set({ isLoading: true, error: null });
    try {
      const params: any = { limit: 100 };
      if (priority && priority !== 'all') params.priority = priority;
      const res = await messagesApi.getImportant(params);
      set({ messages: res.data, isLoading: false, lastFetched: new Date() });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  // Silent background fetch — no loading spinner, only updates state if new data detected
  silentFetch: async () => {
    try {
      const res = await messagesApi.getImportant({ limit: 100 });
      const incoming = res.data as MessageClassification[];
      const current = get().messages;

      // Detect new messages: count changed OR latest classified_at differs
      const hasNew =
        incoming.length !== current.length ||
        (incoming.length > 0 &&
          current.length > 0 &&
          incoming[0].classified_at !== current[0].classified_at);

      if (hasNew) {
        set({ messages: incoming, lastFetched: new Date(), hasNewMessages: true });
        return true;
      }
      return false;
    } catch {
      // Silent — never surface errors for background polls
      return false;
    }
  },

  clearNewMessageFlag: () => set({ hasNewMessages: false }),

  fetchSummary: async (userId) => {
    try {
      const res = await aiApi.getSummary(userId);
      set({ summary: res.data });
    } catch {
      // Summary may not exist yet — ignore 404
      set({ summary: null });
    }
  },

  generateSummary: async (userId) => {
    set({ isLoading: true, error: null });
    try {
      const res = await aiApi.generateSummary(userId);
      set({ summary: res.data, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false, summary: null });
    }
  },

  setFilter: (filter) => set({ filter }),

  refresh: async () => {
    set({ isRefreshing: true });
    const { filter } = get();
    try {
      const params: any = { limit: 100 };
      if (filter !== 'all') params.priority = filter;
      const res = await messagesApi.getImportant(params);
      set({ messages: res.data, isRefreshing: false, lastFetched: new Date(), hasNewMessages: false });
    } catch (e: any) {
      set({ error: e.message, isRefreshing: false });
    }
  },

  filteredMessages: () => {
    const { messages, filter } = get();
    if (filter === 'all') return messages;
    return messages.filter((m) => m.priority === filter);
  },
}));
