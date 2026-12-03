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
  addCartItem,
  deleteUserPhoto as apiDeleteUserPhoto,
  getCart,
  getMe,
  getToken,
  getWishlist,
  login as apiLogin,
  oauthStartUrl,
  removeCartItem,
  removeWishlistItem,
  setProfilePhoto as apiSetProfilePhoto,
  setToken,
  signup as apiSignup,
  toggleWishlistItem,
  updateCartItem,
  updateMe as apiUpdateMe,
  uploadUserPhoto as apiUploadUserPhoto,
} from "@/lib/api";
import {
  addGuestCartItem,
  clearGuestCart,
  readGuestCart,
  removeGuestCartItem,
  updateGuestCartItem,
  type GuestCartLineInput,
} from "@/lib/guestCart";
import type { Cart, User, Wishlist } from "@/lib/types";

type SignupInput = {
  name: string;
  email: string;
  password: string;
  usual_size?: string | null;
  style_tags?: string[];
};

type AuthContextValue = {
  user: User | null;
  cart: Cart | null;
  wishlist: Wishlist | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (input: SignupInput) => Promise<void>;
  startSocialLogin: (provider: string, callbackUrl: string) => void;
  loginWithToken: (token: string) => Promise<void>;
  logout: () => void;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  refreshUser: () => Promise<void>;
  addCartLine: (input: GuestCartLineInput) => Promise<void>;
  updateCartLine: (itemId: number, quantity: number) => Promise<void>;
  removeCartLine: (itemId: number) => Promise<void>;
  clearLocalGuestCart: () => void;
  toggleWishlist: (
    productId: number,
  ) => Promise<{ wished: boolean; wishCount: number }>;
  removeFromWishlist: (productId: number) => Promise<void>;
  updateUsualSize: (usualSize: string) => Promise<void>;
  updateProfile: (input: {
    name?: string;
    usual_size?: string | null;
    style_tags?: string[];
    phone?: string | null;
    address?: string | null;
    address_detail?: string | null;
    card_number?: string | null;
    card_expiry?: string | null;
  }) => Promise<void>;
  uploadPhoto: (file: File) => Promise<void>;
  deletePhoto: (photoId: number) => Promise<void>;
  setAsProfilePhoto: (photoId: number) => Promise<void>;
};

const emptyCart: Cart = { items: [], total_quantity: 0, total_price: 0 };
const emptyWishlist: Wishlist = { items: [], total_count: 0, product_ids: [] };

const AuthContext = createContext<AuthContextValue | null>(null);

async function mergeGuestCartIntoAccount() {
  const guest = readGuestCart();
  if (!guest.items.length) return;
  for (const item of guest.items) {
    await addCartItem({
      product_id: item.product_id,
      size: item.size,
      color: item.color,
      quantity: item.quantity,
    });
  }
  clearGuestCart();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [wishlist, setWishlist] = useState<Wishlist | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshCart = useCallback(async () => {
    if (!getToken()) {
      setCart(readGuestCart());
      return;
    }
    try {
      const next = await getCart();
      setCart(next);
    } catch {
      setCart(emptyCart);
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    if (!getToken()) {
      setWishlist(emptyWishlist);
      return;
    }
    try {
      const next = await getWishlist();
      setWishlist(next);
    } catch {
      setWishlist(emptyWishlist);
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
          setCart(readGuestCart());
          setWishlist(emptyWishlist);
          setLoading(false);
        }
        return;
      }

      try {
        const me = await getMe();
        if (cancelled) return;
        setUser(me);
        try {
          await mergeGuestCartIntoAccount();
        } catch {
          /* keep server cart if merge fails */
        }
        const [nextCart, nextWishlist] = await Promise.all([
          getCart(),
          getWishlist(),
        ]);
        if (!cancelled) {
          setCart(nextCart);
          setWishlist(nextWishlist);
        }
      } catch {
        setToken(null);
        if (!cancelled) {
          setUser(null);
          setCart(readGuestCart());
          setWishlist(emptyWishlist);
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
      await mergeGuestCartIntoAccount();
      await Promise.all([refreshCart(), refreshWishlist()]);
    },
    [refreshCart, refreshWishlist],
  );

  const signup = useCallback(
    async (input: SignupInput) => {
      const res = await apiSignup(input);
      setToken(res.access_token);
      setUser(res.user);
      await mergeGuestCartIntoAccount();
      await Promise.all([refreshCart(), refreshWishlist()]);
    },
    [refreshCart, refreshWishlist],
  );

  const loginWithToken = useCallback(
    async (token: string) => {
      setToken(token);
      const me = await getMe();
      setUser(me);
      await mergeGuestCartIntoAccount();
      await Promise.all([refreshCart(), refreshWishlist()]);
    },
    [refreshCart, refreshWishlist],
  );

  const startSocialLogin = useCallback(
    (provider: string, callbackUrl: string) => {
      window.location.href = oauthStartUrl(provider, callbackUrl);
    },
    [],
  );

  const updateProfile = useCallback(
    async (input: {
      name?: string;
      usual_size?: string | null;
      style_tags?: string[];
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

  const uploadPhoto = useCallback(async (file: File) => {
    const me = await apiUploadUserPhoto(file);
    setUser(me);
  }, []);

  const deletePhoto = useCallback(async (photoId: number) => {
    const me = await apiDeleteUserPhoto(photoId);
    setUser(me);
  }, []);

  const setAsProfilePhoto = useCallback(async (photoId: number) => {
    const me = await apiSetProfilePhoto(photoId);
    setUser(me);
  }, []);

  const addCartLine = useCallback(
    async (input: GuestCartLineInput) => {
      if (!getToken()) {
        setCart(addGuestCartItem(input));
        return;
      }
      await addCartItem({
        product_id: input.product_id,
        size: input.size,
        color: input.color,
        quantity: input.quantity,
      });
      await refreshCart();
    },
    [refreshCart],
  );

  const updateCartLine = useCallback(
    async (itemId: number, quantity: number) => {
      if (!getToken()) {
        setCart(updateGuestCartItem(itemId, quantity));
        return;
      }
      await updateCartItem(itemId, quantity);
      await refreshCart();
    },
    [refreshCart],
  );

  const removeCartLine = useCallback(
    async (itemId: number) => {
      if (!getToken()) {
        setCart(removeGuestCartItem(itemId));
        return;
      }
      await removeCartItem(itemId);
      await refreshCart();
    },
    [refreshCart],
  );

  const clearLocalGuestCart = useCallback(() => {
    setCart(clearGuestCart());
  }, []);

  const toggleWishlist = useCallback(async (productId: number) => {
    const res = await toggleWishlistItem(productId);
    setWishlist(res.wishlist);
    return { wished: res.wished, wishCount: res.wish_count };
  }, []);

  const removeFromWishlist = useCallback(async (productId: number) => {
    const next = await removeWishlistItem(productId);
    setWishlist(next);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setCart(readGuestCart());
    setWishlist(emptyWishlist);
  }, []);

  const value = useMemo(
    () => ({
      user,
      cart,
      wishlist,
      loading,
      login,
      signup,
      startSocialLogin,
      loginWithToken,
      logout,
      refreshCart,
      refreshWishlist,
      refreshUser,
      addCartLine,
      updateCartLine,
      removeCartLine,
      clearLocalGuestCart,
      toggleWishlist,
      removeFromWishlist,
      updateUsualSize,
      updateProfile,
      uploadPhoto,
      deletePhoto,
      setAsProfilePhoto,
    }),
    [
      user,
      cart,
      wishlist,
      loading,
      login,
      signup,
      startSocialLogin,
      loginWithToken,
      logout,
      refreshCart,
      refreshWishlist,
      refreshUser,
      addCartLine,
      updateCartLine,
      removeCartLine,
      clearLocalGuestCart,
      toggleWishlist,
      removeFromWishlist,
      updateUsualSize,
      updateProfile,
      uploadPhoto,
      deletePhoto,
      setAsProfilePhoto,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
