import { create } from 'zustand';
import { User, userApi, storage } from '../services/api';

interface UserStore {
  userId: string | null;
  user: User | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  setUserId: (id: string) => void;
  loadUser: (userId: string) => Promise<void>;
  register: (phone: string, name?: string) => Promise<User>;
  updatePreferences: (prefs: Record<string, boolean>) => Promise<void>;
  updateGroups: (groupIds: string[]) => Promise<void>;
  logout: () => void;
}

export const useUserStore = create<UserStore>((set, get) => ({
  userId: null,
  user: null,
  isLoading: false,
  error: null,

  setUserId: (id) => set({ userId: id }),

  loadUser: async (userId) => {
    set({ isLoading: true, error: null });
    try {
      const res = await userApi.getProfile(userId);
      set({ user: res.data, userId, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  register: async (phone, name) => {
    set({ isLoading: true, error: null });
    try {
      const res = await userApi.register(phone, name);
      const user = res.data;
      await storage.setUserId(user.id);
      await storage.setPhone(phone);
      set({ user, userId: user.id, isLoading: false });
      return user;
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
      throw e;
    }
  },

  updatePreferences: async (prefs) => {
    const { userId, user } = get();
    if (!userId || !user) return;
    set({ isLoading: true });
    try {
      const res = await userApi.updatePreferences(userId, prefs);
      set({ user: res.data, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  updateGroups: async (groupIds) => {
    const { userId } = get();
    if (!userId) return;
    set({ isLoading: true });
    try {
      const res = await userApi.updateGroups(userId, groupIds);
      set({ user: res.data, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  logout: () => {
    storage.clear();
    set({ userId: null, user: null, error: null });
  },
}));
