/**
 * API client — طبقة HTTP واحدة للـFrontend.
 *
 * - Token Bearer من تخزين الجلسة (لا role مخزَّن — الدور يُقرأ من /me فقط).
 * - معالجة موحدة للأخطاء: 401 (انتهاء الجلسة) / 403 / 404 / 409 / 422 / 429 / 500.
 * - لا تُعرض أبدًا تفاصيل استثناءات داخلية للمستخدم — رسائل آمنة فقط.
 */

// Same-origin — الـSPA تُقدَّم من Laravel نفسه، والـAPI على نفس النطاق بدون CORS.
// لا حاجة لأي VITE_API_URL بعد الدمج (قرار معماري: تطبيق واحد).
export const API_BASE_URL: string = "/api/v1";

export const API_ORIGIN = "";

const TOKEN_KEY = "ls_token";
const ADMIN_TOKEN_KEY = "ls_admin_token";

export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;

  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage غير متاح — الجلسة تبقى في الذاكرة فقط
  }
}

export function getAdminToken(): string | null {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
    else localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // Storage غير متاح
  }
}

/** بث انتهاء الجلسة (401) — يستمع إليه StoreContext لمسح حالة المستخدم. */
export function notifyUnauthorized(scope: "customer" | "admin" = "customer"): void {
  window.dispatchEvent(new CustomEvent(scope === "admin" ? "ls:admin_unauthorized" : "ls:unauthorized"));
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  /** طلب multipart (رفع ملفات) — يُمرَّر FormData مباشرة. */
  formData?: FormData;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, headers = {}, formData } = options;

  const isAdminRequest = path.startsWith("/admin") && path !== "/admin/login";
  const requestHeaders: Record<string, string> = { Accept: "application/json", ...headers };
  const token = isAdminRequest ? getAdminToken() : getToken();
  if (token) requestHeaders.Authorization = `Bearer ${token}`;
  if (body !== undefined && !(body instanceof FormData)) {
    requestHeaders["Content-Type"] = "application/json";
  }

  let payload: BodyInit | undefined;
  if (formData) payload = formData;
  else if (body !== undefined) payload = JSON.stringify(body);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: payload,
      credentials: "omit",
    });
  } catch {
    // فشل الشبكة — لا تفاصيل داخلية
    throw new ApiError(0, "Unable to reach the server. Please check your connection and try again.");
  }

  const isLoginEndpoint = path === "/login" || path === "/admin/login" || path === "/register";
  if (response.status === 401 && !isLoginEndpoint) {
    notifyUnauthorized(isAdminRequest ? "admin" : "customer");
  }

  if (!response.ok) {
    let message = "Something went wrong. Please try again.";
    let data: unknown = null;
    try {
      data = await response.json();
      const payload = data as { message?: string; errors?: Record<string, string[]> };
      // رسالة حقل محددة (أكثر فائدة للمستخدم) أولًا، ثم رسالة عامة آمنة
      if (payload.errors) {
        const first = Object.values(payload.errors)[0];
        if (Array.isArray(first) && first[0]) message = first[0];
      } else if (typeof payload.message === "string" && payload.message) {
        message = payload.message;
      }
    } catch {
      // جسم غير JSON — الرسالة العامة تبقى
    }
    throw new ApiError(response.status, message, data);
  }

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return (await response.json()) as T;
  }
  return (await response.text()) as unknown as T;
}

export const api = {
  get: <T>(path: string, headers?: Record<string, string>) => apiRequest<T>(path, { method: "GET", headers }),
  post: <T>(path: string, body?: unknown, headers?: Record<string, string>) =>
    apiRequest<T>(path, { method: "POST", body, headers }),
  put: <T>(path: string, body?: unknown, headers?: Record<string, string>) =>
    apiRequest<T>(path, { method: "PUT", body, headers }),
  patch: <T>(path: string, body?: unknown, headers?: Record<string, string>) =>
    apiRequest<T>(path, { method: "PATCH", body, headers }),
  del: <T>(path: string, headers?: Record<string, string>) => apiRequest<T>(path, { method: "DELETE", headers }),
  upload: <T>(path: string, formData: FormData) => apiRequest<T>(path, { method: "POST", formData }),
};
