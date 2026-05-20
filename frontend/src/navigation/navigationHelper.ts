import { create } from 'zustand';

export type ScreenName = 'Splash' | 'Auth' | 'GroupSelect' | 'Main' | 'Preferences';

interface NavigationState {
  currentScreen: ScreenName;
  history: ScreenName[];
  navigate: (screen: ScreenName) => void;
  replace: (screen: ScreenName) => void;
  goBack: () => void;
  reset: (state: { index: number; routes: { name: ScreenName }[] }) => void;
}

export const useNavigationStore = create<NavigationState>((set) => ({
  currentScreen: 'Splash',
  history: ['Splash'],
  navigate: (screen) => set((state) => {
    if (state.currentScreen === screen) return {};
    return {
      currentScreen: screen,
      history: [...state.history, screen],
    };
  }),
  replace: (screen) => set((state) => {
    const newHistory = [...state.history];
    if (newHistory.length > 0) {
      newHistory[newHistory.length - 1] = screen;
    } else {
      newHistory.push(screen);
    }
    return {
      currentScreen: screen,
      history: newHistory,
    };
  }),
  goBack: () => set((state) => {
    if (state.history.length <= 1) return {};
    const newHistory = state.history.slice(0, -1);
    const prevScreen = newHistory[newHistory.length - 1];
    return {
      currentScreen: prevScreen,
      history: newHistory,
    };
  }),
  reset: (state) => set(() => {
    const mainRoute = state.routes[0]?.name || 'Auth';
    return {
      currentScreen: mainRoute,
      history: [mainRoute],
    };
  }),
}));

export function useNavigation<T = any>() {
  const navigate = useNavigationStore((state) => state.navigate);
  const replace = useNavigationStore((state) => state.replace);
  const goBack = useNavigationStore((state) => state.goBack);
  const reset = useNavigationStore((state) => state.reset);

  return {
    navigate,
    replace,
    goBack,
    reset,
  };
}
