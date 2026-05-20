import { create } from 'zustand';
import { MessageClassification, DailySummary, messagesApi, aiApi } from '../services/api';

type FilterType = 'all' | 'high' | 'medium' | 'low';

interface MessageStore {
  messages: MessageClassification[];
  summary: DailySummary | null;
  filter: FilterType;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  lastFetched: Date | null;

  // Actions
  fetchMessages: (priority?: string) => Promise<void>;
  fetchSummary: (userId: string) => Promise<void>;
  setFilter: (filter: FilterType) => void;
  refresh: () => Promise<void>;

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

  fetchSummary: async (userId) => {
    try {
      const res = await aiApi.getSummary(userId);
      set({ summary: res.data });
    } catch {
      // Summary may not exist yet — ignore 404
      set({ summary: null });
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
      set({ messages: res.data, isRefreshing: false, lastFetched: new Date() });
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
