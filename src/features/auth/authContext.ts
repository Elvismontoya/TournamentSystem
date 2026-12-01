import { createContext, useContext } from 'react';
import type { Session, User } from '../../api/auth.ts';

// Who is logged in, shared by the whole app (AuthProvider). `checking` while a saved session
// is being confirmed with the server on load.

export interface Auth {
  user: User | null;
  checking: boolean;
  /** Throws ApiError (wrong email or password, server down). */
  login: (email: string, password: string, remember: boolean) => Promise<User>;
  /** Keeps a session the API already opened (confirming the email logs in). */
  adopt: (session: Session) => void;
  /** The account changed (its name, from Mi perfil): the menu shows it right away. */
  updateUser: (user: User) => void;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth debe usarse dentro de <AuthProvider>.');
  return auth;
}
