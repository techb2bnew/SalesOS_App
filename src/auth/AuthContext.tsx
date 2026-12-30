import { useQueryClient } from '@tanstack/react-query';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as authApi from '../api/auth';
import { setSessionHandlers, setTokens } from '../api/client';
import {
  clearSession,
  loadSession,
  saveSession,
  type Session,
} from './session';
import { forgetDevice, keepDeviceRegistered } from '../fcm';
import { cancelReminders } from '../reminders';

type AuthState = {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: authApi.User | null;
  /** Shown on the login screen after the server ends a session. */
  notice: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthState['status']>('loading');
  const [user, setUser] = useState<authApi.User | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const session = useRef<Session | null>(null);
  // Keychain writes run in order, so a late save cannot undo a logout.
  const storage = useRef<Promise<unknown>>(Promise.resolve());

  const store = useCallback((next: Session | null) => {
    session.current = next;
    storage.current = storage.current
      .then(() => (next ? saveSession(next) : clearSession()))
      .catch(() => {
        // The session still works in memory; only staying logged in is lost.
      });
  }, []);

  const endSession = useCallback(
    (message: string | null) => {
      // Before the login is dropped, which the server call needs.
      forgetDevice();
      setTokens(null);
      store(null);
      // The next person on this phone must not get these.
      cancelReminders().catch(() => {});
      queryClient.clear();
      setUser(null);
      setNotice(message);
      setStatus('signedOut');
    },
    [queryClient, store],
  );

  useEffect(() => {
    let active = true;
    setSessionHandlers({
      onTokensRenewed: tokens => {
        if (session.current) {
          store({ ...session.current, tokens });
        }
      },
      onSessionExpired: () =>
        endSession('Your session has expired. Please log in again.'),
    });

    loadSession().then(saved => {
      if (!active) {
        return;
      }
      if (!saved) {
        setStatus('signedOut');
        return;
      }
      session.current = saved;
      setTokens(saved.tokens);
      setUser(saved.user);
      setStatus('signedIn');
      // Checks the login and picks up name or role changes.
      authApi
        .getMe()
        .then(fresh => {
          if (active && session.current?.user.id === fresh.id) {
            store({ ...session.current, user: fresh });
            setUser(fresh);
          }
        })
        .catch(() => {
          // An expired login is handled above; offline keeps the saved user.
        });
    });
    return () => {
      active = false;
    };
  }, [endSession, store]);

  useEffect(() => {
    if (status === 'signedIn') {
      return keepDeviceRegistered();
    }
  }, [status]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await authApi.login(email, password);
      const tokens = {
        access_token: result.tokens.access_token,
        refresh_token: result.tokens.refresh_token,
      };
      setTokens(tokens);
      store({ tokens, user: result.user });
      setUser(result.user);
      setNotice(null);
      setStatus('signedIn');
    },
    [store],
  );

  const signOut = useCallback(() => endSession(null), [endSession]);

  const value = useMemo(
    () => ({ status, user, notice, signIn, signOut }),
    [status, user, notice, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return value;
}
