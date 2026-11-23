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
  oauthStartUrl,
  setToken,
  signup as apiSignup,
  updateMe as apiUpdateMe,
} from "@/lib/api";
import type { Cart, User } from "@/lib/types";

type SignupInput = {
  name: string;
  email: string;
  password: string;
  usual_size?: string | null;
};

type AuthContextValue = {
  user: User | null;
  cart: Cart | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (input: SignupInput) => Promise<void>;
  startSocialLogin: (provider: string, callbackUrl: string) => void;
  loginWithToken: (token: string) => Promise<void>;
  logout: () => void;
  refreshCart: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUsualSize: (usualSize: string) => Promise<void>;
  updateProfile: (input: {
    name?: string;
    usual_size?: string | null;
    phone?: string | null;
    address?: string | null;
    address_detail?: string | null;
    card_number?: string | null;
    card_expiry?: string | null;
  }) => Promise<void>;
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

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      return;
    }
    const me = await getMe();
    setUser(me);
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
    async (input: SignupInput) => {
      const res = await apiSignup(input);
      setToken(res.access_token);
      setUser(res.user);
      await refreshCart();
    },
    [refreshCart],
  );

  const loginWithToken = useCallback(
    async (token: string) => {
      setToken(token);
      const me = await getMe();
      setUser(me);
      await refreshCart();
    },
    [refreshCart],
  );

  const startSocialLogin = useCallback(
    (provider: string, callbackUrl: string) => {
      // Always go through OAuth start: real provider or consent simulation
      window.location.href = oauthStartUrl(provider, callbackUrl);
    },
    [],
  );

  const updateProfile = useCallback(
    async (input: {
      name?: string;
      usual_size?: string | null;
      phone?: string | null;
      address?: string | null;
      address_detail?: string | null;
      card_number?: string | null;
      card_expiry?: string | null;
    }) => {
      const me = await apiUpdateMe(input);
      setUser(me);
    },
    [],
  );

  const updateUsualSize = useCallback(
    async (usualSize: string) => {
      await updateProfile({ usual_size: usualSize });
    },
    [updateProfile],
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
      startSocialLogin,
      loginWithToken,
      logout,
      refreshCart,
      refreshUser,
      updateUsualSize,
      updateProfile,
    }),
    [
      user,
      cart,
      loading,
      login,
      signup,
      startSocialLogin,
      loginWithToken,
      logout,
      refreshCart,
      refreshUser,
      updateUsualSize,
      updateProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
