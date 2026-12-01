import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi, type Session, type User } from '../../api/auth.ts';
import { clearToken, getToken, saveToken, SESSION_EXPIRED } from '../../api/sessionToken.ts';
import { AuthContext, type Auth } from './authContext.ts';

/**
 * Keeps the session: on load it confirms a saved token with the server, and it forgets the
 * user when the server says the session is over (expired, or the server restarted).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(() => getToken() !== null);

  useEffect(() => {
    if (getToken() === null) return;
    let active = true;
    authApi
      .me()
      .then(
        (found) => {
          if (active) setUser(found);
        },
        () => {
          // Unknown or expired token (the client already forgot it), or no server.
          if (active) setUser(null);
        },
      )
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
    };
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => {
      window.removeEventListener(SESSION_EXPIRED, onExpired);
    };
  }, []);

  const login = useCallback(async (email: string, password: string, remember: boolean) => {
    const session = await authApi.login(email, password, remember);
    saveToken(session.token, remember);
    setUser(session.user);
    return session.user;
  }, []);

  const adopt = useCallback((session: Session) => {
    saveToken(session.token, false);
    setUser(session.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Even if the server can't be reached, this browser forgets the session.
    }
    clearToken();
    setUser(null);
  }, []);

  const updateUser = useCallback((changed: User) => {
    setUser(changed);
  }, []);

  const value = useMemo<Auth>(
    () => ({ user, checking, login, adopt, updateUser, logout }),
    [user, checking, login, adopt, updateUser, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
