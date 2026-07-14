import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authApi } from '@/api/auth';
import { STORAGE_KEYS } from '@/lib/constants';
import type { AuthMode, AuthResponse, User } from '@/types';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  authMode: AuthMode | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  loadAuthMode: () => Promise<void>;
  accessLogin: (password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshAccessToken: () => Promise<void>;
  fetchUser: () => Promise<void>;
  clearError: () => void;
  setUser: (user: User | null) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      authMode: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      loadAuthMode: async () => {
        try {
          const response = await authApi.getMode();
          set({ authMode: response.mode });
        } catch (error) {
          console.error('Load auth mode error:', error);
          set({ authMode: 'access' });
        }
      },

      accessLogin: async (password: string) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.accessLogin({ password: password.trim() });
          persistAuthSession(response, set);
        } catch (error: any) {
          set({
            error: getAccessLoginErrorMessage(error),
            isLoading: false,
          });
          throw error;
        }
      },

      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.login({ email, password });
          persistAuthSession(response, set);
        } catch (error: any) {
          set({
            error: error.response?.data?.message || '登录失败',
            isLoading: false,
          });
          throw error;
        }
      },

      register: async (email: string, password: string, displayName: string) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.register({ email, password, displayName });
          persistAuthSession(response, set);
        } catch (error: any) {
          set({
            error: error.response?.data?.message || '注册失败',
            isLoading: false,
          });
          throw error;
        }
      },

      logout: async () => {
        try {
          const { user } = get();
          if (user) {
            await authApi.logout(user.id);
          }
        } catch (error) {
          console.error('Logout error:', error);
        } finally {
          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
          });
          localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
          localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
          localStorage.removeItem(STORAGE_KEYS.USER);
        }
      },

      refreshAccessToken: async () => {
        const { refreshToken } = get();
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }

        try {
          const response = await authApi.refreshTokens(refreshToken);
          const newRefreshToken = response.refreshToken || refreshToken;
          set({
            user: response.user || get().user,
            accessToken: response.accessToken,
            refreshToken: newRefreshToken,
            isAuthenticated: true,
          });
          localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, response.accessToken);
          localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, newRefreshToken);
          if (response.user) {
            localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(response.user));
          }
        } catch (error) {
          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
          });
          localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
          localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
          localStorage.removeItem(STORAGE_KEYS.USER);
          throw error;
        }
      },

      clearError: () => set({ error: null }),

      setUser: (user: User | null) => set({ user }),

      fetchUser: async () => {
        const { accessToken } = get();
        if (!accessToken) {
          throw new Error('No access token');
        }
        try {
          const response = await authApi.getMe();
          set({ user: response });
          localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(response));
        } catch (error: any) {
          console.error('Fetch user error:', error);
          throw error;
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
    },
  ),
);

function persistAuthSession(
  response: AuthResponse,
  set: (state: Partial<AuthState>) => void,
) {
  set({
    user: response.user,
    accessToken: response.accessToken,
    refreshToken: response.refreshToken,
    isAuthenticated: true,
    isLoading: false,
  });
  localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, response.accessToken);
  localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, response.refreshToken);
  localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(response.user));
}

function getAccessLoginErrorMessage(error: any): string {
  if (error?.response?.status === 401) {
    return '访问密码错误';
  }

  if (error?.response?.data?.message) {
    return error.response.data.message;
  }

  if (error?.code === 'ERR_NETWORK' || !error?.response) {
    return '无法连接后端服务，请确认后端已启动';
  }

  return '访问失败，请稍后重试';
}
