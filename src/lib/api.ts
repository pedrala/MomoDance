import catalog from "@/data/catalog.json";
import type {
  AuthProvider,
  AuthResponse,
  Cart,
  GuestOrderCreateInput,
  KakaoPayReadyInput,
  KakaoPayReadyResult,
  Order,
  OrderCreateInput,
  PayInput,
  PayPalCreateInput,
  PayPalCreateResult,
  Product,
  TossPayCreateInput,
  TossPayCreateResult,
  NaverPayReserveInput,
  NaverPayReserveResult,
  AdminInquiry,
  AdminInquiryList,
  AdminUser,
  CommunityBoardPost,
  CommunityCityStat,
  CommunityChat,
  CommunityPhoto,
  CommunityTutorialNote,
  CommunityGroupDetail,
  CommunityGroupSummary,
  ProductInquiry,
  ProductInquiryList,
  ProductReview,
  ProductReviewList,
  TryOnJob,
  User,
  Wishlist,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

const TOKEN_KEY = "momodance_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  auth = false,
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (auth) {
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = `요청 실패 (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") {
        detail = data.detail;
      } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
        detail = String(data.detail[0].msg).replace(/^Value error, /, "");
      }
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function catalogProducts(category?: string): Product[] {
  const items = catalog as Product[];
  if (!category) return items;
  return items.filter((p) => p.category === category);
}

function catalogProduct(id: number): Product | undefined {
  return (catalog as Product[]).find((p) => p.id === id);
}

/** Prefer live API; fall back to bundled catalog so images/products work without backend. */
export async function getProducts(category?: string): Promise<Product[]> {
  const query = category ? `?category=${encodeURIComponent(category)}` : "";
  try {
    return await apiFetch<Product[]>(`/api/products${query}`);
  } catch {
    return catalogProducts(category);
  }
}

export async function getProduct(id: number): Promise<Product> {
  try {
    return await apiFetch<Product>(`/api/products/${id}`);
  } catch {
    const product = catalogProduct(id);
    if (!product) throw new Error("상품을 찾을 수 없습니다.");
    return product;
  }
}

export function signup(input: {
  email: string;
  name: string;
  password: string;
  usual_size?: string | null;
  style_tags?: string[];
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function login(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function findId(input: {
  name: string;
  phone: string;
}): Promise<{
  accounts: { email_masked: string; auth_provider: string }[];
}> {
  return apiFetch("/api/auth/find-id", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function forgotPassword(input: {
  email: string;
  name?: string;
}): Promise<{
  message: string;
  reset_token: string | null;
  auth_provider: string | null;
}> {
  return apiFetch("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function resetPassword(input: {
  token: string;
  password: string;
}): Promise<{ message: string }> {
  return apiFetch("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function changePassword(input: {
  current_password: string;
  new_password: string;
}): Promise<{ message: string }> {
  return apiFetch(
    "/api/auth/change-password",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true,
  );
}

export function getAuthProviders(): Promise<AuthProvider[]> {
  return apiFetch<AuthProvider[]>("/api/auth/providers");
}

export function oauthDemoLogin(
  provider: string,
  state: string,
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/oauth/demo", {
    method: "POST",
    body: JSON.stringify({ provider, state }),
  });
}

export function oauthStartUrl(provider: string, redirect: string): string {
  return `${API_BASE}/api/auth/oauth/${encodeURIComponent(provider)}/start?${new URLSearchParams({ redirect }).toString()}`;
}

export function getMe(): Promise<User> {
  return apiFetch<User>("/api/auth/me", {}, true);
}

export function updateMe(input: {
  usual_size?: string | null;
  style_tags?: string[];
  name?: string;
  phone?: string | null;
  address?: string | null;
  address_detail?: string | null;
  card_number?: string | null;
  card_expiry?: string | null;
}): Promise<User> {
  return apiFetch<User>(
    "/api/auth/me",
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
    true,
  );
}

export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function uploadUserPhoto(file: File): Promise<User> {
  const token = getToken();
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/api/auth/photos`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    let message = text || res.statusText;
    try {
      const data = JSON.parse(text) as { detail?: string };
      if (data.detail) message = data.detail;
    } catch {
      /* keep */
    }
    throw new Error(message);
  }
  return res.json() as Promise<User>;
}

export function deleteUserPhoto(photoId: number): Promise<User> {
  return apiFetch<User>(`/api/auth/photos/${photoId}`, { method: "DELETE" }, true);
}

export function setProfilePhoto(photoId: number): Promise<User> {
  return apiFetch<User>(
    `/api/auth/photos/${photoId}/profile`,
    { method: "POST" },
    true,
  );
}

export function startTryOn(input: {
  product_id: number;
  photo_id?: number | null;
}): Promise<TryOnJob> {
  return apiFetch<TryOnJob>(
    "/api/tryon",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true,
  );
}

export function getTryOnJob(jobId: number): Promise<TryOnJob> {
  return apiFetch<TryOnJob>(`/api/tryon/${jobId}`, {}, true);
}

export function listTryOnJobs(): Promise<TryOnJob[]> {
  return apiFetch<TryOnJob[]>("/api/tryon", {}, true);
}

export function getCart(): Promise<Cart> {
  return apiFetch<Cart>("/api/cart", {}, true);
}

export function addCartItem(input: {
  product_id: number;
  size: string;
  color: string;
  quantity: number;
}): Promise<Cart> {
  return apiFetch<Cart>(
    "/api/cart/items",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true,
  );
}

export function updateCartItem(itemId: number, quantity: number): Promise<Cart> {
  return apiFetch<Cart>(
    `/api/cart/items/${itemId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ quantity }),
    },
    true,
  );
}

export function removeCartItem(itemId: number): Promise<Cart> {
  return apiFetch<Cart>(
    `/api/cart/items/${itemId}`,
    { method: "DELETE" },
    true,
  );
}

export function getWishlist(): Promise<Wishlist> {
  return apiFetch<Wishlist>("/api/wishlist", {}, true);
}

export type BulkOrderInput = {
  name: string;
  company: string;
  phone: string;
  email: string;
  product_numbers: string;
  quantity: number | null;
  message: string;
  desired_date: string;
  payment_method: string;
  cash_receipt: boolean;
  tax_invoice: boolean;
  privacy_agreed: boolean;
  website: string;
};

export async function createBulkOrderRequest(
  input: BulkOrderInput,
): Promise<{ id: number }> {
  const res = await fetch(`${API_BASE}/api/bulk-orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `요청 실패 (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") {
        detail = data.detail;
      } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
        detail = String(data.detail[0].msg).replace(/^Value error, /, "");
      }
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json() as Promise<{ id: number }>;
}

export function getProductWishCount(productId: number): Promise<{ count: number }> {
  return apiFetch<{ count: number }>(`/api/wishlist/products/${productId}/count`);
}

export function toggleWishlistItem(
  productId: number,
): Promise<{ wished: boolean; wish_count: number; wishlist: Wishlist }> {
  return apiFetch<{ wished: boolean; wish_count: number; wishlist: Wishlist }>(
    "/api/wishlist/toggle",
    {
      method: "POST",
      body: JSON.stringify({ product_id: productId }),
    },
    true,
  );
}

export function removeWishlistItem(productId: number): Promise<Wishlist> {
  return apiFetch<Wishlist>(
    `/api/wishlist/items/${productId}`,
    { method: "DELETE" },
    true,
  );
}

export function createOrder(input: OrderCreateInput): Promise<Order> {
  return apiFetch<Order>(
    "/api/orders",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true,
  );
}

export function createGuestOrder(input: GuestOrderCreateInput): Promise<Order> {
  return apiFetch<Order>("/api/orders/guest", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function lookupGuestOrder(input: {
  order_id: number;
  guest_email: string;
}): Promise<Order> {
  return apiFetch<Order>("/api/orders/guest/lookup", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getOrders(): Promise<Order[]> {
  return apiFetch<Order[]>("/api/orders", {}, true);
}

export function getOrder(orderId: number): Promise<Order> {
  return apiFetch<Order>(`/api/orders/${orderId}`, {}, true);
}

export function getGuestOrder(orderId: number, token: string): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/guest/${orderId}?${new URLSearchParams({ token }).toString()}`,
  );
}

export function payGuestOrder(
  orderId: number,
  token: string,
  input: PayInput,
): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/guest/${orderId}/pay?${new URLSearchParams({ token }).toString()}`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function payOrder(orderId: number, input: PayInput): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/${orderId}/pay`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true,
  );
}

export function readyKakaoPay(
  orderId: number,
  input: KakaoPayReadyInput,
): Promise<KakaoPayReadyResult> {
  return apiFetch<KakaoPayReadyResult>(
    `/api/orders/${orderId}/kakaopay/ready`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true,
  );
}

export function readyGuestKakaoPay(
  orderId: number,
  token: string,
  input: KakaoPayReadyInput,
): Promise<KakaoPayReadyResult> {
  return apiFetch<KakaoPayReadyResult>(
    `/api/orders/guest/${orderId}/kakaopay/ready?${new URLSearchParams({ token }).toString()}`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function approveKakaoPay(
  orderId: number,
  pgToken: string,
): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/${orderId}/kakaopay/approve`,
    {
      method: "POST",
      body: JSON.stringify({ pg_token: pgToken }),
    },
    true,
  );
}

export function approveGuestKakaoPay(
  orderId: number,
  token: string,
  pgToken: string,
): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/guest/${orderId}/kakaopay/approve?${new URLSearchParams({ token }).toString()}`,
    {
      method: "POST",
      body: JSON.stringify({ pg_token: pgToken }),
    },
  );
}

export function createPayPalOrder(
  orderId: number,
  input: PayPalCreateInput,
): Promise<PayPalCreateResult> {
  return apiFetch<PayPalCreateResult>(
    `/api/orders/${orderId}/paypal/create`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true,
  );
}

export function createGuestPayPalOrder(
  orderId: number,
  token: string,
  input: PayPalCreateInput,
): Promise<PayPalCreateResult> {
  return apiFetch<PayPalCreateResult>(
    `/api/orders/guest/${orderId}/paypal/create?${new URLSearchParams({ token }).toString()}`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function capturePayPalOrder(
  orderId: number,
  paypalOrderId: string,
): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/${orderId}/paypal/capture`,
    {
      method: "POST",
      body: JSON.stringify({ paypal_order_id: paypalOrderId }),
    },
    true,
  );
}

export function captureGuestPayPalOrder(
  orderId: number,
  token: string,
  paypalOrderId: string,
): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/guest/${orderId}/paypal/capture?${new URLSearchParams({ token }).toString()}`,
    {
      method: "POST",
      body: JSON.stringify({ paypal_order_id: paypalOrderId }),
    },
  );
}

export function createTossPayOrder(
  orderId: number,
  input: TossPayCreateInput,
): Promise<TossPayCreateResult> {
  return apiFetch<TossPayCreateResult>(
    `/api/orders/${orderId}/tosspay/create`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true,
  );
}

export function createGuestTossPayOrder(
  orderId: number,
  token: string,
  input: TossPayCreateInput,
): Promise<TossPayCreateResult> {
  return apiFetch<TossPayCreateResult>(
    `/api/orders/guest/${orderId}/tosspay/create?${new URLSearchParams({ token }).toString()}`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function confirmTossPayOrder(
  orderId: number,
  input: { payment_key: string; toss_order_id: string; amount: number },
): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/${orderId}/tosspay/confirm`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true,
  );
}

export function confirmGuestTossPayOrder(
  orderId: number,
  token: string,
  input: { payment_key: string; toss_order_id: string; amount: number },
): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/guest/${orderId}/tosspay/confirm?${new URLSearchParams({ token }).toString()}`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function reserveNaverPayOrder(
  orderId: number,
  input: NaverPayReserveInput,
): Promise<NaverPayReserveResult> {
  return apiFetch<NaverPayReserveResult>(
    `/api/orders/${orderId}/naverpay/reserve`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true,
  );
}

export function reserveGuestNaverPayOrder(
  orderId: number,
  token: string,
  input: NaverPayReserveInput,
): Promise<NaverPayReserveResult> {
  return apiFetch<NaverPayReserveResult>(
    `/api/orders/guest/${orderId}/naverpay/reserve?${new URLSearchParams({ token }).toString()}`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function applyNaverPayOrder(
  orderId: number,
  paymentId: string,
): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/${orderId}/naverpay/apply`,
    {
      method: "POST",
      body: JSON.stringify({ payment_id: paymentId }),
    },
    true,
  );
}

export function applyGuestNaverPayOrder(
  orderId: number,
  token: string,
  paymentId: string,
): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/guest/${orderId}/naverpay/apply?${new URLSearchParams({ token }).toString()}`,
    {
      method: "POST",
      body: JSON.stringify({ payment_id: paymentId }),
    },
  );
}

export function cancelOrder(orderId: number): Promise<Order> {
  return apiFetch<Order>(
    `/api/orders/${orderId}/cancel`,
    { method: "POST" },
    true,
  );
}

export function getProductReviews(
  productId: number,
): Promise<ProductReviewList> {
  // Pass token when present so the server can mark the viewer's own review.
  return apiFetch<ProductReviewList>(
    `/api/products/${productId}/reviews`,
    {},
    Boolean(getToken()),
  );
}

export async function createProductReview(
  productId: number,
  input: { rating: number; body: string; photos?: File[] },
): Promise<ProductReview> {
  // Multipart so photos are optional: with none, only rating/body are sent.
  const token = getToken();
  const form = new FormData();
  form.append("rating", String(input.rating));
  form.append("body", input.body);
  for (const file of input.photos ?? []) form.append("photos", file);
  const res = await fetch(`${API_BASE}/api/products/${productId}/reviews`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
    cache: "no-store",
  });
  if (!res.ok) {
    let message = `요청 실패 (${res.status})`;
    try {
      const data = (await res.json()) as { detail?: unknown };
      if (typeof data.detail === "string") message = data.detail;
    } catch {
      /* keep */
    }
    throw Object.assign(new Error(message), { status: res.status });
  }
  return res.json() as Promise<ProductReview>;
}

export async function getReviewEligibility(productId: number): Promise<boolean> {
  const data = await apiFetch<{ can_review: boolean }>(
    `/api/products/${productId}/reviews/eligibility`,
    {},
    true,
  );
  return data.can_review;
}

export function getProductInquiries(
  productId: number,
): Promise<ProductInquiryList> {
  // Pass token when present so private posts can be listed as locked for members.
  return apiFetch<ProductInquiryList>(
    `/api/products/${productId}/inquiries`,
    {},
    Boolean(getToken()),
  );
}

export function createProductInquiry(
  productId: number,
  question: string,
  isPublic = true,
): Promise<ProductInquiry> {
  return apiFetch<ProductInquiry>(
    `/api/products/${productId}/inquiries`,
    {
      method: "POST",
      body: JSON.stringify({ question, is_public: isPublic }),
    },
    true,
  );
}

/** Moderators only: the server refuses everyone else (403). */
export function deleteProductReview(
  productId: number,
  reviewId: number,
): Promise<void> {
  return apiFetch<void>(
    `/api/products/${productId}/reviews/${reviewId}`,
    { method: "DELETE" },
    true,
  );
}

export function deleteProductInquiry(
  productId: number,
  inquiryId: number,
): Promise<void> {
  return apiFetch<void>(
    `/api/products/${productId}/inquiries/${inquiryId}`,
    { method: "DELETE" },
    true,
  );
}

const ADMIN_TOKEN_KEY = "momodance_admin_token";

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  else sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

async function adminFetch<T>(
  path: string,
  options: RequestInit = {},
  auth = false,
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (
    !headers.has("Content-Type") &&
    options.body &&
    !(options.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }
  if (auth) {
    const token = getAdminToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `요청 실패 (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") {
        detail = data.detail;
      } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
        detail = String(data.detail[0].msg).replace(/^Value error, /, "");
      }
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export function adminLogin(
  username: string,
  password: string,
): Promise<{ token: string }> {
  return adminFetch<{ token: string }>("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function getAdminInquiries(
  unansweredOnly = true,
): Promise<AdminInquiryList> {
  const q = unansweredOnly ? "?unanswered_only=true" : "?unanswered_only=false";
  return adminFetch<AdminInquiryList>(`/api/admin/inquiries${q}`, {}, true);
}

export function answerAdminInquiry(
  inquiryId: number,
  answer: string,
): Promise<AdminInquiry> {
  return adminFetch<AdminInquiry>(
    `/api/admin/inquiries/${inquiryId}/answer`,
    {
      method: "POST",
      body: JSON.stringify({ answer }),
    },
    true,
  );
}

export type AdminProductInput = Omit<
  Product,
  "id" | "slug" | "managed" | "style_tags" | "look_tag" | "gender"
> & {
  gender: "female" | "male" | "unisex";
  /** Empty = the server makes one (product-<id>). */
  slug: string | null;
  look_tag: string | null;
  style_tags: string[];
};

export function getAdminProducts(): Promise<{
  items: Product[];
  categories: string[];
}> {
  return adminFetch("/api/admin/products", {}, true);
}

export function createAdminProduct(input: AdminProductInput): Promise<Product> {
  return adminFetch<Product>(
    "/api/admin/products",
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function updateAdminProduct(
  id: number,
  input: AdminProductInput,
): Promise<Product> {
  return adminFetch<Product>(
    `/api/admin/products/${id}`,
    { method: "PUT", body: JSON.stringify(input) },
    true,
  );
}

export function deleteAdminProduct(id: number): Promise<void> {
  return adminFetch<void>(`/api/admin/products/${id}`, { method: "DELETE" }, true);
}

/** Uploads one picture and returns the path to store on the product. */
export async function uploadAdminProductImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const data = await adminFetch<{ url: string }>(
    "/api/admin/products/images",
    { method: "POST", body: form },
    true,
  );
  return data.url;
}

export function getAdminUsers(params: {
  q?: string;
  moderatorsOnly?: boolean;
}): Promise<AdminUser[]> {
  const search = new URLSearchParams();
  if (params.moderatorsOnly) search.set("moderators_only", "true");
  else search.set("q", params.q ?? "");
  return adminFetch<AdminUser[]>(`/api/admin/users?${search}`, {}, true);
}

export function setAdminModerator(
  userId: number,
  canModerate: boolean,
): Promise<AdminUser> {
  return adminFetch<AdminUser>(
    `/api/admin/users/${userId}/moderator`,
    {
      method: "PUT",
      body: JSON.stringify({ can_moderate: canModerate }),
    },
    true,
  );
}

export function getCommunityCities(): Promise<CommunityCityStat[]> {
  return apiFetch<CommunityCityStat[]>("/api/community/cities");
}

export function getCommunityCity(city: string): Promise<CommunityCityStat> {
  return apiFetch<CommunityCityStat>(`/api/community/cities/${encodeURIComponent(city)}`);
}

export function createCommunityCity(input: {
  name: string;
  country: string;
  continent: string;
  locale: string;
}): Promise<CommunityCityStat> {
  return apiFetch<CommunityCityStat>(
    "/api/community/cities",
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function getCityGroups(city: string): Promise<CommunityGroupSummary[]> {
  // Pass the token when present so the server can mark the groups the viewer joined.
  return apiFetch<CommunityGroupSummary[]>(
    `/api/community/cities/${encodeURIComponent(city)}/groups`,
    {},
    Boolean(getToken()),
  );
}

export function createCityGroup(
  city: string,
  input: {
    song: string;
    title: string;
    event_date: string;
    place: string;
    body: string;
  },
): Promise<CommunityGroupDetail> {
  return apiFetch<CommunityGroupDetail>(
    `/api/community/cities/${encodeURIComponent(city)}/groups`,
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function getCommunityGroup(groupId: number): Promise<CommunityGroupDetail> {
  return apiFetch<CommunityGroupDetail>(
    `/api/community/groups/${groupId}`,
    {},
    Boolean(getToken()),
  );
}

export function joinCommunityGroup(groupId: number): Promise<CommunityGroupDetail> {
  return apiFetch<CommunityGroupDetail>(
    `/api/community/groups/${groupId}/join`,
    { method: "POST" },
    true,
  );
}

export function leaveCommunityGroup(groupId: number): Promise<CommunityGroupDetail> {
  return apiFetch<CommunityGroupDetail>(
    `/api/community/groups/${groupId}/join`,
    { method: "DELETE" },
    true,
  );
}

export function getGroupChat(groupId: number): Promise<CommunityChat> {
  return apiFetch<CommunityChat>(`/api/community/groups/${groupId}/chat`, {}, true);
}

export function enterGroupChat(groupId: number): Promise<CommunityChat> {
  return apiFetch<CommunityChat>(
    `/api/community/groups/${groupId}/chat/enter`,
    { method: "POST" },
    true,
  );
}

export function sendGroupChatMessage(groupId: number, body: string): Promise<CommunityChat> {
  return apiFetch<CommunityChat>(
    `/api/community/groups/${groupId}/chat/messages`,
    { method: "POST", body: JSON.stringify({ body }) },
    true,
  );
}

export function updateCommunityGroup(
  groupId: number,
  input: {
    song: string;
    title: string;
    event_date: string;
    place: string;
    body: string;
  },
): Promise<CommunityGroupDetail> {
  return apiFetch<CommunityGroupDetail>(
    `/api/community/groups/${groupId}`,
    { method: "PATCH", body: JSON.stringify(input) },
    true,
  );
}

export function deleteCommunityGroup(groupId: number): Promise<void> {
  return apiFetch<void>(`/api/community/groups/${groupId}`, { method: "DELETE" }, true);
}

export function getGroupPosts(groupId: number): Promise<CommunityBoardPost[]> {
  return apiFetch<CommunityBoardPost[]>(
    `/api/community/groups/${groupId}/posts`,
    {},
    Boolean(getToken()),
  );
}

export function createGroupPost(
  groupId: number,
  input: { title: string; body: string },
): Promise<CommunityBoardPost> {
  return apiFetch<CommunityBoardPost>(
    `/api/community/groups/${groupId}/posts`,
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function deleteGroupPost(groupId: number, postId: number): Promise<void> {
  return apiFetch<void>(
    `/api/community/groups/${groupId}/posts/${postId}`,
    { method: "DELETE" },
    true,
  );
}

export function getTutorialNotes(groupId: number): Promise<CommunityTutorialNote[]> {
  return apiFetch<CommunityTutorialNote[]>(
    `/api/community/groups/${groupId}/tutorial-notes`,
    {},
    Boolean(getToken()),
  );
}

export function createTutorialNote(
  groupId: number,
  input: { seconds: number; body: string },
): Promise<CommunityTutorialNote> {
  return apiFetch<CommunityTutorialNote>(
    `/api/community/groups/${groupId}/tutorial-notes`,
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function deleteTutorialNote(groupId: number, noteId: number): Promise<void> {
  return apiFetch<void>(
    `/api/community/groups/${groupId}/tutorial-notes/${noteId}`,
    { method: "DELETE" },
    true,
  );
}

export function getGroupPhotos(groupId: number): Promise<CommunityPhoto[]> {
  return apiFetch<CommunityPhoto[]>(
    `/api/community/groups/${groupId}/photos`,
    {},
    Boolean(getToken()),
  );
}

export async function uploadGroupPhoto(groupId: number, file: File): Promise<CommunityPhoto> {
  const token = getToken();
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/api/community/groups/${groupId}/photos`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
    cache: "no-store",
  });
  if (!res.ok) {
    let message = `요청 실패 (${res.status})`;
    try {
      const data = (await res.json()) as { detail?: unknown };
      if (typeof data.detail === "string") message = data.detail;
    } catch {
      /* keep */
    }
    throw new Error(message);
  }
  return res.json() as Promise<CommunityPhoto>;
}

export function deleteGroupPhoto(groupId: number, photoId: number): Promise<void> {
  return apiFetch<void>(
    `/api/community/groups/${groupId}/photos/${photoId}`,
    { method: "DELETE" },
    true,
  );
}

/** Prices are in Korean won: "47,000원" in Korean, "₩47,000" in the other languages. */
export function formatPrice(price: number, locale = "ko"): string {
  const amount = new Intl.NumberFormat("en-US").format(price);
  return locale === "ko" ? `${amount}원` : `₩${amount}`;
}

export function formatOrderStatus(status: string): string {
  switch (status) {
    case "pending_payment":
      return "결제 대기";
    case "paid":
      return "결제 완료";
    case "cancelled":
      return "취소됨";
    default:
      return status;
  }
}
