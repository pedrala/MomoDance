"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  getCart,
  getMe,
  getToken,
  login as apiLogin,
  setToken,
  signup as apiSignup,
} from "@/lib/api";
import type { Cart, User } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  cart: Cart | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshCart: () => Promise<void>;
};

const emptyCart: Cart = { items: [], total_quantity: 0, total_price: 0 };

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshCart = useCallback(async () => {
    if (!getToken()) {
      setCart(null);
      return;
    }
    try {
      const next = await getCart();
      setCart(next);
    } catch {
      setCart(emptyCart);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      const token = getToken();
      if (!token) {
        if (!cancelled) {
          setUser(null);
          setCart(null);
          setLoading(false);
        }
        return;
      }

      try {
        const me = await getMe();
        if (cancelled) return;
        setUser(me);
        const nextCart = await getCart();
        if (!cancelled) setCart(nextCart);
      } catch {
        setToken(null);
        if (!cancelled) {
          setUser(null);
          setCart(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    boot();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiLogin({ email, password });
      setToken(res.access_token);
      setUser(res.user);
      await refreshCart();
    },
    [refreshCart],
  );

  const signup = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await apiSignup({ name, email, password });
      setToken(res.access_token);
      setUser(res.user);
      await refreshCart();
    },
    [refreshCart],
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setCart(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      cart,
      loading,
      login,
      signup,
      logout,
      refreshCart,
    }),
    [user, cart, loading, login, signup, logout, refreshCart],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
