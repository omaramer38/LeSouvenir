/**
 * Endpoints — دوال Typed للـAPI الخام (Laravel Resources).
 * الـadapters تحوّل هذه الأشكال إلى أنواع الـFrontend (لا كسر للـAPI لصالح مكوّن واحد).
 */
import { api, getAdminToken as getAdminTokenFromClient, getToken as getTokenFromClient, API_BASE_URL as API_BASE_URL_FROM_CLIENT } from "./client";

// ── أشكال الـAPI الخام (مرآة لـLaravel Resources) ───────────────────────

export interface ApiCategory {
  id: number;
  name: string;
  slug: string;
  copy: string | null;
  image: string | null;
  is_archived: boolean;
  display_order: number;
}

export interface ApiScent {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
  price_adjustment?: string | null;
  is_available?: boolean | null;
  image?: string | null;
  display_order?: number | null;
}

export interface ApiProduct {
  id: number;
  name: string;
  slug: string;
  subtitle: string | null;
  description: string | null;
  price: string;
  original_price: string | null;
  discount_percent: string | null;
  rating: number;
  reviews_count: number;
  image: string | null;
  is_featured: boolean;
  is_box?: boolean;
  box_items_count?: number | null;
  allow_customer_notes?: boolean;
  customer_notes_placeholder?: string | null;
  stock_quantity: number | null;
  views_count?: number;
  burn_time: string | null;
  ingredients: string | null;
  how_to_use: string | null;
  safety: string | null;
  notes: { top: string[]; heart: string[]; base: string[] } | null;
  category?: ApiCategory | null;
  images?: { path: string; is_primary: boolean; sort_order: number }[];
  scents?: ApiScent[];
  collections?: { id: number; name: string; slug: string }[];
}

export interface ApiCollection {
  id: number;
  name: string;
  slug: string;
  type: "core" | "seasonal" | "festival";
  description: string | null;
  image: string | null;
  accent: string | null;
  is_visible: boolean;
  display_order: number;
  products?: { id: number; name: string; slug: string; price: string; image: string | null }[];
}

export interface ApiFaq {
  id: number;
  title_en: string;
  title_ar: string;
  steps_en: string[];
  steps_ar: string[];
  icon: "flame" | "sparkles" | "help" | null;
  display_order: number;
  is_visible?: boolean;
}

export interface ApiGovernorate {
  id: number;
  name_en: string;
  name_ar: string;
  shipping_cost: string;
  is_active: boolean;
  sort_order: number;
}

export interface ApiSettings {
  contact: Record<string, unknown>;
  delivery: Record<string, unknown>;
  payment: Record<string, unknown>;
  homepage: Record<string, unknown>;
  policies: Record<string, unknown>;
  mail?: Record<string, unknown>;
}

export interface ApiOrderItem {
  id: number;
  product_id: number | null;
  product_name: string;
  scent_name: string | null;
  customer_note?: string | null;
  unit_price: string;
  quantity: number;
  line_total: string;
  image_path: string | null;
}

export interface ApiPayment {
  id: number;
  order_id: number;
  method: string;
  amount: string;
  status: string;
  proof_path?: string | null;
  verified_at?: string | null;
  paid_at?: string | null;
  created_at?: string | null;
}

export interface ApiOrder {
  id: number;
  order_number: string;
  status: string;
  payment_method: string | null;
  payment_status: string;
  subtotal: string;
  discount_amount: string;
  shipping_cost: string;
  total: string;
  placed_at: string | null;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  customer_secondary_phone: string | null;
  governorate_name: string | null;
  city: string | null;
  district: string | null;
  street_address: string | null;
  notes: string | null;
  items?: ApiOrderItem[];
  payments?: ApiPayment[];
  coupon?: { code: string; type: string; value: string } | null;
}

export interface ApiReview {
  id: number;
  product_id: number;
  product_name?: string;
  author_name: string;
  rating: number;
  body: string;
  status?: string;
  created_at: string;
}

export interface ApiCoupon {
  id: number;
  code: string;
  type: "percentage" | "fixed";
  value: string;
  expires_at: string | null;
  usage_limit: number | null;
  used_count?: number;
  min_order: string | null;
  applies_to: "all" | "products" | "collections";
  product_ids?: number[];
  collection_ids?: number[];
  is_active?: boolean;
}

export interface ApiUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: "customer" | "admin";
  email_verified_at?: string | null;
  created_at?: string | null;
  orders_count?: number;
  total_spent?: number;
}

export interface ApiPagination<T> {
  data: T[];
  links?: unknown;
  meta?: { current_page: number; last_page: number; per_page: number; total: number };
}

// ── Auth ──────────────────────────────────────────────────────────────────

export function apiLogin(body: { email: string; password: string }) {
  return api.post<{ token: string; user: ApiUser }>("/login", body);
}

export function apiAdminLogin(body: { email: string; password: string }) {
  return api.post<{ token: string; user: ApiUser }>("/admin/login", body);
}

export function apiRegister(body: { name: string; email: string; phone?: string; password: string }) {
  return api.post<{ token: string; user: ApiUser }>("/register", body);
}

export function apiLogout() {
  return api.post<{ message: string }>("/logout");
}

export function apiMe() {
  return api.get<{ data: ApiUser }>("/me");
}

export function apiAdminMe() {
  return api.get<{ data: ApiUser }>("/admin/me");
}

export function apiAdminLogout() {
  return api.post<{ message: string }>("/admin/logout");
}

/**
 * جلب كل الصفحات من endpoint يدعم pagination ({ data, meta.last_page }).
 * إذا كانت البيانات صفحة واحدة (الأكثر شيوعًا) يرسل طلبًا واحدًا فقط.
 */
async function fetchAllPages<T>(baseUrlWithPerPage: string, maxPages = 20): Promise<ApiPagination<T>> {
  const first = await api.get<ApiPagination<T>>(baseUrlWithPerPage);
  const lastPage = Math.min(first.meta?.last_page ?? 1, maxPages);
  if (lastPage <= 1) return first;

  const sep = baseUrlWithPerPage.includes("?") ? "&" : "?";
  const rest = await Promise.all(
    Array.from({ length: lastPage - 1 }, (_, idx) =>
      api.get<ApiPagination<T>>(`${baseUrlWithPerPage}${sep}page=${idx + 2}`),
    ),
  );

  const allData = [...first.data, ...rest.flatMap((page) => page.data)];
  return {
    data: allData,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: first.meta?.per_page ?? 100,
      total: first.meta?.total ?? allData.length,
    },
  };
}

// ── Public catalog ────────────────────────────────────────────────────────

export function apiPublicProducts(params = "") {
  return fetchAllPages<ApiProduct>(`/products?per_page=100${params}`);
}

export function apiPublicFeatured() {
  return api.get<ApiPagination<ApiProduct>>("/products/featured?per_page=12");
}

export function apiProductReviews(slug: string) {
  return api.get<ApiPagination<ApiReview>>(`/products/${encodeURIComponent(slug)}/reviews?per_page=20`);
}

export function apiPublicCategories() {
  return api.get<ApiPagination<ApiCategory>>("/categories?per_page=100");
}

export function apiPublicCollections() {
  return api.get<ApiPagination<ApiCollection>>("/collections?per_page=100");
}

export function apiPublicScents() {
  return api.get<{ data: ApiScent[] }>("/scents");
}

export function apiPublicFaqs() {
  return api.get<ApiPagination<ApiFaq>>("/faqs?per_page=100");
}

export function apiPublicReviews() {
  return api.get<ApiPagination<ApiReview>>("/reviews?per_page=50");
}

export function apiPublicSettings() {
  return api.get<{ data: ApiSettings }>("/store/settings");
}

export function apiPublicGovernorates() {
  return api.get<ApiPagination<ApiGovernorate>>("/store/governorates?per_page=100");
}

export function apiValidateCoupon(code: string, items: { product_id: number; quantity: number }[]) {
  return api.post<{
    valid: boolean;
    code: string;
    type: "percentage" | "fixed";
    value: number;
    discount_amount: string | number;
  }>("/coupons/validate", { code, items });
}

export function apiRecordVisit(visitorId: string, path: string) {
  return api.post<{ recorded: boolean }>("/analytics/visit", { visitor_id: visitorId, path });
}

export function apiRecordProductView(slug: string) {
  return api.post<{ recorded: boolean }>(`/products/${encodeURIComponent(slug)}/view`);
}

export interface ApiAdminAnalytics {
  today_visitors: number;
  last_7_days_visitors: number;
  total_unique_visitors: number;
  total_page_views: number;
  top_products: { id: number; name: string; slug: string; views_count: number }[];
}

export function apiAdminAnalytics() {
  return api.get<ApiAdminAnalytics>("/admin/analytics");
}

export interface ApiAdminAnalyticsReport {
  days: number;
  summary: {
    revenue: number;
    total_orders: number;
    active_orders: number;
    cancelled_orders: number;
    average_order_value: number;
    unique_visitors: number;
    page_views: number;
    conversion_rate: number;
  };
  timeline: {
    date: string;
    label: string;
    revenue: number;
    orders: number;
    visitors: number;
    page_views: number;
  }[];
  status_breakdown: { status: string; count: number }[];
  payment_breakdown: { method: string; count: number; revenue: number }[];
  top_selling: { name: string; units_sold: number; revenue: number }[];
  most_viewed: { id: number; name: string; views: number }[];
  top_governorates: { name: string; orders: number; revenue: number }[];
}

export function apiAdminAnalyticsReport(days: 7 | 30 | 90 | 365 = 30, refresh = false) {
  return api.get<ApiAdminAnalyticsReport>(`/admin/analytics/report?days=${days}${refresh ? "&refresh=1" : ""}`);
}

// ── Checkout ──────────────────────────────────────────────────────────────

export interface CheckoutPayload {
  items: { product_id: number; quantity: number; scent_name?: string; customer_note?: string }[];
  customer: {
    name: string;
    email?: string;
    phone?: string;
    secondary_phone?: string;
    city?: string;
    district?: string;
    street_address?: string;
  };
  payment_method: "instapay" | "vodafone";
  governorate?: string;
  coupon_code?: string;
  notes?: string;
  proof_path?: string;
  idempotency_key?: string;
}

export function apiCheckout(payload: CheckoutPayload) {
  return api.post<{ data: ApiOrder }>("/checkout", payload);
}

export function apiUploadProof(file: File) {
  const formData = new FormData();
  formData.append("proof", file);
  return api.upload<{ proof_path: string }>("/checkout/upload-proof", formData);
}

// ── Customer ──────────────────────────────────────────────────────────────

export function apiMyOrders() {
  return api.get<ApiPagination<ApiOrder>>("/orders?per_page=50");
}

export function apiMyOrder(orderId: number) {
  return api.get<{ data: ApiOrder }>(`/orders/${orderId}`);
}

export function apiUpdateProfile(body: Record<string, unknown>) {
  return api.put<{ data: ApiUser }>("/profile", body);
}

export function apiCreateReview(body: { product_id: number; rating: number; body: string }) {
  return api.post<{ data: ApiReview }>("/reviews", body);
}

export function apiWishlist() {
  return api.get<ApiPagination<ApiProduct>>("/wishlist?per_page=100");
}

export function apiWishlistToggle(productId: number) {
  return api.post<{ wishlisted: boolean }>(`/wishlist/${productId}/toggle`);
}

// ── Admin ─────────────────────────────────────────────────────────────────

export interface AdminProductPayload {
  category_id: number;
  name: string;
  slug?: string;
  subtitle?: string;
  description?: string;
  price: number;
  original_price?: number | null;
  discount_percent?: number | null;
  image?: string | null;
  images?: string[];
  is_featured?: boolean;
  is_box?: boolean;
  box_items_count?: number | null;
  allow_customer_notes?: boolean;
  customer_notes_placeholder?: string | null;
  stock_quantity?: number | null;
  burn_time?: string | null;
  ingredients?: string | null;
  how_to_use?: string | null;
  safety?: string | null;
  notes?: { top: string[]; heart: string[]; base: string[] } | null;
  scents?: number[];
  collections?: number[];
}

export function apiAdminProducts(params = "") {
  return fetchAllPages<ApiProduct>(`/admin/products?per_page=100${params}`);
}

export function apiAdminCreateProduct(payload: AdminProductPayload) {
  return api.post<{ data: ApiProduct }>("/admin/products", payload);
}

export function apiAdminUpdateProduct(productId: number, payload: Partial<AdminProductPayload>) {
  return api.put<{ data: ApiProduct }>(`/admin/products/${productId}`, payload);
}

export function apiAdminDeleteProduct(productId: number) {
  return api.del<{ message: string }>(`/admin/products/${productId}`);
}

export function apiAdminUpdateStock(productId: number, stockQuantity: number | null) {
  return api.put<{ data: ApiProduct }>(`/admin/products/${productId}/stock`, { stock_quantity: stockQuantity });
}

export function apiAdminApplyDiscount(productIds: number[], percent: number) {
  return api.post<{ updated: number }>("/admin/products/apply-discount", { product_ids: productIds, percent });
}

export function apiAdminUploadProductImage(file: File) {
  const formData = new FormData();
  formData.append("image", file);
  return api.upload<{ path: string }>("/admin/uploads/product-image", formData);
}

export function apiAdminRemoveDiscount(productIds: number[]) {
  return api.post<{ updated: number }>("/admin/products/remove-discount", { product_ids: productIds });
}

export function apiAdminOrders(params = "") {
  return fetchAllPages<ApiOrder>(`/admin/orders?per_page=100${params}`);
}

export function apiAdminUpdateOrderStatus(orderId: number, status: string) {
  return api.put<{ data: ApiOrder }>(`/admin/orders/${orderId}/status`, { status });
}

export function apiAdminPaymentProof(paymentId: number): Promise<Blob> {
  return apiRequestBlob(`/admin/payments/${paymentId}/proof`);
}

export function apiAdminDeletePaymentProof(paymentId: number) {
  return api.del<{ deleted: boolean; payment_id: number }>(`/admin/payments/${paymentId}/proof`);
}

export function apiAdminBulkDeletePaymentProofs(paymentIds: number[]) {
  return api.post<{ deleted_count: number }>("/admin/payments/proofs/bulk-delete", { payment_ids: paymentIds });
}

export function apiAdminCleanupPaymentProofs(olderThanDays: number) {
  return api.post<{ deleted_db_proofs: number; deleted_orphan_files: number; total_deleted: number }>(
    "/admin/payments/proofs/cleanup",
    { older_than_days: olderThanDays },
  );
}

export function apiAdminCustomers(params = "") {
  return fetchAllPages<ApiUser>(`/admin/customers?per_page=100${params}`);
}

export function apiAdminSendOfferEmail(payload: {
  subject: string;
  headline: string;
  message: string;
  coupon_code?: string;
  cta_text?: string;
}) {
  return api.post<{ sent: number; failed: number; total: number }>("/admin/customers/send-offer", payload);
}

export function apiAdminTestEmail(to: string) {
  return api.post<{ message: string }>("/admin/settings/test-email", { to });
}

export function apiAdminCoupons() {
  return api.get<ApiPagination<ApiCoupon>>("/admin/coupons?per_page=100");
}

export function apiAdminCreateCoupon(payload: Record<string, unknown>) {
  return api.post<{ data: ApiCoupon }>("/admin/coupons", payload);
}

export function apiAdminUpdateCoupon(couponId: number, payload: Record<string, unknown>) {
  return api.put<{ data: ApiCoupon }>(`/admin/coupons/${couponId}`, payload);
}

export function apiAdminDeleteCoupon(couponId: number) {
  return api.del<{ message: string }>(`/admin/coupons/${couponId}`);
}

export function apiAdminCategories() {
  return api.get<ApiPagination<ApiCategory>>("/admin/categories?per_page=100");
}

export function apiAdminCreateCategory(payload: { name: string; copy?: string; image?: string | null }) {
  return api.post<{ data: ApiCategory }>("/admin/categories", payload);
}

export function apiAdminUpdateCategory(categoryId: number, payload: Record<string, unknown>) {
  return api.put<{ data: ApiCategory }>(`/admin/categories/${categoryId}`, payload);
}

export function apiAdminArchiveCategory(categoryId: number) {
  return api.post<{ data: ApiCategory }>(`/admin/categories/${categoryId}/archive`);
}

export function apiAdminRestoreCategory(categoryId: number) {
  return api.post<{ data: ApiCategory }>(`/admin/categories/${categoryId}/restore`);
}

export function apiAdminDeleteCategory(categoryId: number) {
  return api.del<{ message: string }>(`/admin/categories/${categoryId}`);
}

export function apiAdminCollections() {
  return api.get<ApiPagination<ApiCollection>>("/admin/collections?per_page=100");
}

export function apiAdminCreateCollection(payload: Record<string, unknown>) {
  return api.post<{ data: ApiCollection }>("/admin/collections", payload);
}

export function apiAdminUpdateCollection(collectionId: number, payload: Record<string, unknown>) {
  return api.put<{ data: ApiCollection }>(`/admin/collections/${collectionId}`, payload);
}

export function apiAdminDeleteCollection(collectionId: number) {
  return api.del<{ message: string }>(`/admin/collections/${collectionId}`);
}

export function apiAdminToggleCollectionVisibility(collectionId: number) {
  return api.post<{ data: ApiCollection }>(`/admin/collections/${collectionId}/toggle-visibility`);
}

export function apiAdminFaqs() {
  return api.get<ApiPagination<ApiFaq>>("/admin/faqs?per_page=100");
}

export function apiAdminCreateFaq(payload: Record<string, unknown>) {
  return api.post<{ data: ApiFaq }>("/admin/faqs", payload);
}

export function apiAdminUpdateFaq(faqId: number, payload: Record<string, unknown>) {
  return api.put<{ data: ApiFaq }>(`/admin/faqs/${faqId}`, payload);
}

export function apiAdminDeleteFaq(faqId: number) {
  return api.del<{ message: string }>(`/admin/faqs/${faqId}`);
}

export function apiAdminMoveFaq(faqId: number, direction: "up" | "down") {
  return api.post<{ data: ApiFaq }>(`/admin/faqs/${faqId}/move`, { direction });
}

export function apiAdminReviews() {
  return fetchAllPages<ApiReview>("/admin/reviews?per_page=100");
}

export function apiAdminModerateReview(reviewId: number, status: "pending" | "approved" | "hidden") {
  return api.put<{ data: ApiReview }>(`/admin/reviews/${reviewId}/status`, { status });
}

export function apiAdminDeleteReview(reviewId: number) {
  return api.del<{ message: string }>(`/admin/reviews/${reviewId}`);
}

export function apiAdminScents() {
  return api.get<{ data: ApiScent[] }>("/admin/scents");
}

export function apiAdminCreateScent(payload: { name: string; description?: string | null; is_active?: boolean }) {
  return api.post<{ data: ApiScent }>("/admin/scents", payload);
}

export function apiAdminUpdateScent(scentId: number, payload: { name?: string; description?: string | null; is_active?: boolean }) {
  return api.put<{ data: ApiScent }>(`/admin/scents/${scentId}`, payload);
}

export function apiAdminDeleteScent(scentId: number) {
  return api.del<{ message: string }>(`/admin/scents/${scentId}`);
}

export interface ApiNote {
  id: number;
  title: string;
  description: string;
  color: "yellow" | "pink" | "green" | "blue" | "purple";
  is_pinned: boolean;
  is_archived: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export function apiAdminNotes() {
  return api.get<{ data: ApiNote[] }>("/admin/notes");
}

export function apiAdminCreateNote(payload: { title: string; description?: string; color?: string }) {
  return api.post<{ data: ApiNote }>("/admin/notes", payload);
}

export function apiAdminUpdateNote(noteId: number, payload: { title?: string; description?: string; color?: string }) {
  return api.put<{ data: ApiNote }>(`/admin/notes/${noteId}`, payload);
}

export function apiAdminDeleteNote(noteId: number) {
  return api.del<{ message: string }>(`/admin/notes/${noteId}`);
}

export function apiAdminToggleNotePin(noteId: number) {
  return api.post<{ data: ApiNote }>(`/admin/notes/${noteId}/toggle-pin`);
}

export function apiAdminToggleNoteArchive(noteId: number) {
  return api.post<{ data: ApiNote }>(`/admin/notes/${noteId}/toggle-archive`);
}

export function apiAdminResetOperationalData(password: string) {
  return api.post<{
    message: string;
    summary: {
      deleted_orders: number;
      deleted_payments: number;
      deleted_customers: number;
      deleted_visits: number;
      deleted_proof_files: number;
    };
  }>("/admin/system/reset-operational-data", { confirm: "RESET", password });
}

export function apiAdminSettings() {
  return api.get<{ data: ApiSettings }>("/admin/settings");
}

export function apiAdminUpdateSettings(payload: Record<string, unknown>) {
  return api.put<{ data: ApiSettings }>("/admin/settings", payload);
}

export function apiAdminGovernorates() {
  return api.get<ApiPagination<ApiGovernorate>>("/admin/governorates?per_page=100");
}

export function apiAdminCreateGovernorate(payload: { name_en: string; name_ar?: string; shipping_cost: number }) {
  return api.post<{ data: ApiGovernorate }>("/admin/governorates", payload);
}

export function apiAdminUpdateGovernorate(governorateId: number, payload: Record<string, unknown>) {
  return api.put<{ data: ApiGovernorate }>(`/admin/governorates/${governorateId}`, payload);
}

export function apiAdminDeleteGovernorate(governorateId: number) {
  return api.del<{ message: string }>(`/admin/governorates/${governorateId}`);
}

/** طلب Blob (بث ملف إثبات الدفع) — يتطلب التوكن عبر Authorization header. */
async function apiRequestBlob(path: string): Promise<Blob> {
  const token = path.startsWith("/admin") ? getAdminTokenFromClient() : getTokenFromClient();
  const response = await fetch(`${API_BASE_URL_FROM_CLIENT}${path}`, {
    headers: { Accept: "image/*", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!response.ok) throw new Error("Unable to load the payment screenshot.");
  return response.blob();
}

