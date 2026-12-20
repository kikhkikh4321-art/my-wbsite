import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { SUPABASE_CONFIGURED } from '../config/supabase';
import { supabase } from '../lib/supabase';
import { cleanBrowserAuthCodeParam } from '../utils/supabaseAuth';

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  configured: false,
  loading: false,
  session: null,
  user: null,
  isPasswordRecovery: false,
  clearPasswordRecovery: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState<boolean>(SUPABASE_CONFIGURED);
  const [session, setSession] = useState<Session | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  useEffect(() => {
    if (!SUPABASE_CONFIGURED || !supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setLoading(false);

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        cleanBrowserAuthCodeParam();
        if (window.location.hash !== '#/account') {
          window.history.replaceState(window.history.state, '', '#/account');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
      } else if (event === 'SIGNED_IN' || (event === 'INITIAL_SESSION' && nextSession)) {
        cleanBrowserAuthCodeParam();
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
    });

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session ?? null);
        if (data.session) {
          cleanBrowserAuthCodeParam();
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
      subscriptionData.subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        configured: SUPABASE_CONFIGURED,
        loading,
        session,
        user: session?.user ?? null,
        isPasswordRecovery,
        clearPasswordRecovery: () => setIsPasswordRecovery(false),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
