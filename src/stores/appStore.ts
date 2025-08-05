import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { Session } from '@/lib/api';

// UI State Types
interface UIState {
  isLoading: boolean;
  error: string | null;
  currentPage: string;
  sidebarOpen: boolean;
  modalOpen: boolean;
  modalType: 'session' | 'confirm' | 'error' | null;
}

// Session State Types
interface SessionState {
  sessions: Session[];
  currentSession: Session | null;
  sessionsLoading: boolean;
  sessionsError: string | null;
}

// Navigation State Types
interface NavigationState {
  breadcrumbs: Array<{ label: string; path: string }>;
  canGoBack: boolean;
  previousPath: string | null;
}

// Combined App State
interface AppState extends UIState, SessionState, NavigationState {
  // UI Actions
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setCurrentPage: (page: string) => void;
  setSidebarOpen: (open: boolean) => void;
  setModalOpen: (open: boolean, type?: 'session' | 'confirm' | 'error') => void;
  
  // Session Actions
  setSessions: (sessions: Session[]) => void;
  addSession: (session: Session) => void;
  updateSession: (sessionId: string, updates: Partial<Session>) => void;
  setCurrentSession: (session: Session | null) => void;
  setSessionsLoading: (loading: boolean) => void;
  setSessionsError: (error: string | null) => void;
  
  // Navigation Actions
  setBreadcrumbs: (breadcrumbs: Array<{ label: string; path: string }>) => void;
  addBreadcrumb: (breadcrumb: { label: string; path: string }) => void;
  clearBreadcrumbs: () => void;
  setCanGoBack: (canGoBack: boolean) => void;
  setPreviousPath: (path: string | null) => void;
  
  // Reset Actions
  resetUI: () => void;
  resetSessions: () => void;
  resetNavigation: () => void;
  resetAll: () => void;
}

// Initial States
const initialUIState: UIState = {
  isLoading: false,
  error: null,
  currentPage: '',
  sidebarOpen: false,
  modalOpen: false,
  modalType: null,
};

const initialSessionState: SessionState = {
  sessions: [],
  currentSession: null,
  sessionsLoading: false,
  sessionsError: null,
};

const initialNavigationState: NavigationState = {
  breadcrumbs: [],
  canGoBack: false,
  previousPath: null,
};

// Zustand Store
export const useAppStore = create<AppState>()(
  devtools(
    persist(
      (set) => ({
        // Initial State
        ...initialUIState,
        ...initialSessionState,
        ...initialNavigationState,

        // UI Actions
        setLoading: (loading) => set({ isLoading: loading }),
        setError: (error) => set({ error }),
        setCurrentPage: (page) => set({ currentPage: page }),
        setSidebarOpen: (open) => set({ sidebarOpen: open }),
        setModalOpen: (open, type) => set({ modalOpen: open, modalType: type }),

        // Session Actions
        setSessions: (sessions) => {
          console.log('Store: Setting sessions:', sessions);
          set({ sessions });
        },
        addSession: (session) => {
          console.log('Store: Adding session:', session);
          set((state) => ({ 
            sessions: [session, ...state.sessions] 
          }));
        },
        updateSession: (sessionId, updates) => {
          console.log('Store: Updating session:', sessionId, updates);
          set((state) => ({
            sessions: state.sessions.map(session => 
              session.id === sessionId ? { ...session, ...updates } : session
            ),
            currentSession: state.currentSession?.id === sessionId 
              ? { ...state.currentSession, ...updates }
              : state.currentSession
          }));
        },
        setCurrentSession: (session) => {
          console.log('Store: Setting current session:', session);
          set({ currentSession: session });
        },
        setSessionsLoading: (loading) => {
          console.log('Store: Setting sessions loading:', loading);
          set({ sessionsLoading: loading });
        },
        setSessionsError: (error) => {
          console.log('Store: Setting sessions error:', error);
          set({ sessionsError: error });
        },

        // Navigation Actions
        setBreadcrumbs: (breadcrumbs) => set({ breadcrumbs }),
        addBreadcrumb: (breadcrumb) => set((state) => ({
          breadcrumbs: [...state.breadcrumbs, breadcrumb]
        })),
        clearBreadcrumbs: () => set({ breadcrumbs: [] }),
        setCanGoBack: (canGoBack) => set({ canGoBack }),
        setPreviousPath: (path) => set({ previousPath: path }),

        // Reset Actions
        resetUI: () => set(initialUIState),
        resetSessions: () => set(initialSessionState),
        resetNavigation: () => set(initialNavigationState),
        resetAll: () => set({
          ...initialUIState,
          ...initialSessionState,
          ...initialNavigationState,
        }),
      }),
      {
        name: 'medical-soap-app-storage',
        partialize: (state) => ({
          currentPage: state.currentPage,
          breadcrumbs: state.breadcrumbs,
          canGoBack: state.canGoBack,
          previousPath: state.previousPath,
        }),
      }
    ),
    {
      name: 'medical-soap-app-store',
    }
  )
); 