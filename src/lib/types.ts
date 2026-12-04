export type Product = {
  id: number;
  slug: string;
  name: string;
  category: string;
  price: number;
  colors: string[];
  sizes: string[];
  size_tip: string;
  size_up: boolean;
  summary: string;
  description: string;
  fabric: string;
  image: string;
  gallery: string[];
  look_tag: string | null;
  /** Style tag ids this product fits (see src/lib/styleTags.ts). */
  style_tags?: string[];
  /** Edited in the admin page: show its texts as typed instead of the bundled translations. */
  managed?: boolean;
  /** Who the product is for; null on products that were never given one. */
  gender?: "female" | "male" | "unisex" | null;
};

export type UserPhoto = {
  id: number;
  url: string;
  is_profile: boolean;
};

export type TryOnJob = {
  id: number;
  product_id: number;
  photo_id: number;
  status: "pending" | "processing" | "done" | "failed" | string;
  result_url: string | null;
  error: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type User = {
  id: number;
  email: string;
  name: string;
  auth_provider?: string;
  usual_size: string | null;
  /** Style tag ids the member saved (see src/lib/styleTags.ts) */
  style_tags?: string[];
  phone: string | null;
  address: string | null;
  address_detail: string | null;
  card_number: string | null;
  card_expiry: string | null;
  photos?: UserPhoto[];
  profile_photo_url?: string | null;
  profile_photo_id?: number | null;
  /** Background color of the default avatar (used when there is no profile photo) */
  avatar_color?: string | null;
  /** True when the admin allowed this account to delete reviews and inquiries */
  can_moderate?: boolean;
};

export type AuthProvider = {
  id: "google" | "apple" | "kakao" | string;
  mode: "oauth" | "demo" | string;
  start_url: string;
};

export type AuthResponse = {
  access_token: string;
  token_type: string;
  user: User;
};

export type CartItem = {
  id: number;
  product_id: number;
  name: string;
  image: string;
  price: number;
  size: string;
  color: string;
  quantity: number;
  line_total: number;
};

export type Cart = {
  items: CartItem[];
  total_quantity: number;
  total_price: number;
};

export type WishlistItem = {
  id: number;
  product_id: number;
  name: string;
  image: string;
  price: number;
  category: string;
  summary: string;
};

export type Wishlist = {
  items: WishlistItem[];
  total_count: number;
  product_ids: number[];
};

export type OrderItem = {
  id: number;
  product_id: number;
  name: string;
  image: string;
  price: number;
  size: string;
  color: string;
  quantity: number;
  line_total: number;
};

export type Order = {
  id: number;
  status: "pending_payment" | "paid" | "cancelled" | string;
  recipient_name: string;
  phone: string;
  address: string;
  address_detail: string;
  memo: string;
  total_price: number;
  payment_method: string | null;
  payment_ref: string | null;
  paid_at: string | null;
  created_at: string;
  items: OrderItem[];
  is_guest?: boolean;
  guest_email?: string | null;
  guest_token?: string | null;
};

export type OrderCreateInput = {
  recipient_name: string;
  phone: string;
  address: string;
  address_detail?: string;
  memo?: string;
  usual_size?: string | null;
};

export type GuestOrderCreateInput = OrderCreateInput & {
  guest_email: string;
  items: {
    product_id: number;
    size: string;
    color: string;
    quantity: number;
  }[];
};

export type PayInput = {
  method: "card" | "transfer" | "kakaopay" | "paypal" | "tosspay" | "naverpay";
  card_number?: string;
  card_expiry?: string;
  card_cvc?: string;
};

export type KakaoPayReadyInput = {
  approval_url: string;
  cancel_url: string;
  fail_url: string;
};

export type KakaoPayReadyResult = {
  mode: "live" | "demo" | string;
  tid: string;
  redirect_url: string;
  order_id: number;
};

export type PayPalCreateInput = {
  return_url: string;
  cancel_url: string;
};

export type PayPalCreateResult = {
  mode: "live" | "demo" | string;
  paypal_order_id: string;
  redirect_url: string;
  order_id: number;
};

export type TossPayCreateInput = {
  success_url: string;
  fail_url: string;
};

export type TossPayCreateResult = {
  mode: "live" | "demo" | string;
  toss_order_id: string;
  redirect_url: string;
  order_id: number;
};

export type NaverPayReserveInput = {
  return_url: string;
};

export type NaverPayReserveResult = {
  mode: "live" | "demo" | string;
  merchant_pay_key: string;
  reserve_id: string;
  redirect_url: string;
  order_id: number;
};

export type ProductReview = {
  id: number;
  product_id: number;
  rating: number;
  body: string;
  created_at: string;
  photo_urls: string[];
  is_mine: boolean;
};

export type ProductReviewList = {
  items: ProductReview[];
  total_count: number;
};

export type ProductInquiry = {
  id: number;
  product_id: number;
  user_id: number;
  author_name: string;
  question: string;
  is_public: boolean;
  is_secret: boolean;
  answer: string | null;
  answered_at: string | null;
  created_at: string;
};

export type ProductInquiryList = {
  items: ProductInquiry[];
  total_count: number;
};

export type AdminInquiry = {
  id: number;
  product_id: number;
  product_name: string;
  user_id: number;
  author_name: string;
  question: string;
  is_public: boolean;
  answer: string | null;
  answered_at: string | null;
  created_at: string;
};

export type AdminUser = {
  id: number;
  email: string;
  name: string;
  auth_provider: string;
  can_moderate: boolean;
};

export type AdminInquiryList = {
  items: AdminInquiry[];
  total_count: number;
};

export type CommunityCityStat = {
  city: string;
  group_count: number;
  member_count: number;
  // Only for member-added cities; built-in cities are named from the translations.
  name?: string | null;
  country?: string | null;
  continent?: string | null;
  region?: string | null;
  lat?: number | null;
  lng?: number | null;
};

export type CommunityGroupSummary = {
  id: number;
  city: string;
  /** K-POP song the group performs; null on groups made before the field existed */
  song: string | null;
  /** Music video image found automatically from the song name */
  image_url: string | null;
  title: string;
  /** ISO date, e.g. 2026-12-20 */
  event_date: string;
  place: string;
  author_name: string;
  member_count: number;
  joined: boolean;
  is_mine: boolean;
  is_past: boolean;
};

export type CommunityMember = {
  name: string;
  is_host: boolean;
  is_me: boolean;
  profile_photo_url?: string | null;
  avatar_color?: string | null;
};

export type CommunityGroupDetail = CommunityGroupSummary & {
  /** Link to the music video the image was taken from */
  video_url: string | null;
  video_title: string | null;
  /** Most watched dance tutorial / choreography video for the song */
  tutorial_video_id: string | null;
  tutorial_video_title: string | null;
  tutorial_video_url: string | null;
  body: string;
  members: CommunityMember[];
  created_at: string;
};

export type CommunityChatMessage = {
  id: number;
  author_name: string;
  body: string;
  /** ISO datetime in UTC, e.g. 2026-12-11T03:15:00Z */
  created_at: string;
  is_mine: boolean;
  /** The author's profile picture; avatar_color is the default avatar background */
  profile_photo_url?: string | null;
  avatar_color?: string | null;
};

export type CommunityChat = {
  in_room: boolean;
  present: string[];
  messages: CommunityChatMessage[];
};

export type CommunityBoardPost = {
  id: number;
  title: string;
  body: string;
  author_name: string;
  created_at: string;
  is_mine: boolean;
  can_delete: boolean;
};

/** A move explanation tied to a time in the group's tutorial video */
export type CommunityTutorialNote = {
  id: number;
  seconds: number;
  body: string;
  author_name: string;
  profile_photo_url?: string | null;
  avatar_color?: string | null;
  is_mine: boolean;
  can_delete: boolean;
};

export type CommunityPhoto = {
  id: number;
  url: string;
  author_name: string;
  created_at: string;
  is_mine: boolean;
  can_delete: boolean;
};
