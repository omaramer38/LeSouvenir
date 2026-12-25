import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { adminDashboardDataChanged } from "../utils/adminDashboardSync";
import {
  customers as seedCustomers,
  collections as seedCollections,
  orders as seedOrders,
  products as seedProducts,
  reviews as seedReviews,
  seedCategoryCards,
  seedDiscounts,
  seedFaqs,
  seedScents,
  seedSettings,
} from "../data/catalog";
import type {
  CartItem,
  CategoryCardItem,
  Collection,
  Customer,
  Discount,
  FAQItem,
  Note,
  Order,
  OrderItemDetail,
  PaymentMethod,
  Product,
  Review,
  Scent,
  StoreSettings,
  UserAccount,
} from "../types";
import {
  adaptCategoryCard,
  adaptCollection,
  adaptCoupon,
  adaptCustomer,
  adaptFaq,
  adaptGovernorate,
  adaptNote,
  adaptOrder,
  adaptProduct,
  adaptReview,
  adaptScent,
  adaptScentFromProduct,
  adaptSettings,
  adaptUser,
  buildScentIdMap,
} from "../api/adapters";
import type { GovernorateDelivery } from "../types";
import {
  apiAdminApplyDiscount,
  apiAdminBulkDeletePaymentProofs,
  apiAdminCleanupPaymentProofs,
  apiAdminDeletePaymentProof,
  apiAdminProducts,
  apiAdminArchiveCategory,
  apiAdminCategories,
  apiAdminCollections,
  apiAdminCoupons,
  apiAdminCreateCategory,
  apiAdminCreateCollection,
  apiAdminCreateCoupon,
  apiAdminCreateFaq,
  apiAdminCreateGovernorate,
  apiAdminCreateNote,
  apiAdminCreateProduct,
  apiAdminCreateScent,
  apiAdminCustomers,
  apiAdminDeleteCollection,
  apiAdminDeleteCategory,
  apiAdminDeleteCoupon,
  apiAdminDeleteFaq,
  apiAdminDeleteGovernorate,
  apiAdminDeleteNote,
  apiAdminDeleteProduct,
  apiAdminDeleteReview,
  apiAdminDeleteScent,
  apiAdminFaqs,
  apiAdminGovernorates,
  apiAdminLogin,
  apiAdminLogout,
  apiAdminMe,
  apiAdminModerateReview,
  apiAdminMoveFaq,
  apiAdminNotes,
  apiAdminOrders,
  apiAdminRemoveDiscount,
  apiAdminResetOperationalData,
  apiAdminRestoreCategory,
  apiAdminReviews,
  apiAdminScents,
  apiAdminSettings,
  apiAdminToggleCollectionVisibility,
  apiAdminToggleNoteArchive,
  apiAdminToggleNotePin,
  apiAdminUpdateCategory,
  apiAdminUpdateCollection,
  apiAdminUpdateCoupon,
  apiAdminUpdateFaq,
  apiAdminUpdateGovernorate,
  apiAdminUpdateNote,
  apiAdminUpdateOrderStatus,
  apiAdminUpdateProduct,
  apiAdminUpdateScent,
  apiAdminUpdateSettings,
  apiAdminUpdateStock,
  apiAdminUploadProductImage,
  apiCheckout,
  apiCreateReview,
  apiLogin,
  apiLogout,
  apiMe,
  apiMyOrders,
  apiPublicCategories,
  apiPublicCollections,
  apiPublicFaqs,
  apiPublicGovernorates,
  apiPublicProducts,
  apiPublicReviews,
  apiPublicScents,
  apiPublicSettings,
  apiRegister,
  apiUpdateProfile,
  apiUploadProof,
  apiWishlist,
  apiWishlistToggle,
  type CheckoutPayload,
} from "../api/endpoints";
import { getAdminToken, getToken, setAdminToken, setToken } from "../api/client";

interface PlaceOrderData {
  customer: string;
  email?: string;
  phone?: string;
  secondaryPhone?: string;
  governorate?: string;
  city?: string;
  district?: string;
  streetAddress?: string;
  total: number;
  discount?: number;
  discountCode?: string;
  notes?: string;
  items: number;
  paymentMethod?: PaymentMethod;
  paymentScreenshot?: string;
  /** مسار إثبات الدفع من طبقة الرفع (uploadProof) — لا يُقبل مسار اعتباطي. */
  proofPath?: string;
  idempotencyKey?: string;
  orderedItems?: OrderItemDetail[];
}

interface StoreContextValue {
  products: Product[];
  collections: Collection[];
  orders: Order[];
  /** طلبات العميل الحالي (من /orders) — فصل عن قائمة الأدمن. */
  myOrders: Order[];
  customers: Customer[];
  reviews: Review[];
  scents: Scent[];
  notes: Note[];
  discounts: Discount[];
  faqs: FAQItem[];
  categoryCards: CategoryCardItem[];
  settings: StoreSettings;
  cart: CartItem[];
  cartOpen: boolean;
  wishlist: number[];
  isAdmin: boolean;
  /** صحيح بعد اكتمال محاولة استعادة الجلسة (حتى لو بلا توكن) — يمنع التوجيه الخاطئ قبل /me. */
  sessionReady: boolean;
  /** صحيح بعد اكتمال أول تحميل لطلبات وعملاء الأدمن — يمنع إظهار 0 مضلّل أثناء التحميل. */
  adminDashboardReady: boolean;
  currentUser: UserAccount | null;
  authModalOpen: boolean;
  authModalMode: "login" | "register";
  cartTotal: number;
  addToCart: (product: Product, selectedScent?: string, quantity?: number, note?: string) => void;
  updateCartQuantity: (productId: number, quantity: number, selectedScent?: string, note?: string) => void;
  removeFromCart: (productId: number, selectedScent?: string, note?: string) => void;
  clearCart: () => void;
  setCartOpen: (open: boolean) => void;
  toggleWishlist: (productId: number) => void;
  adminLogin: (email: string, password: string) => Promise<boolean>;
  adminLogout: () => void;

  // Products
  addProduct: (product: Omit<Product, "id" | "slug">) => Promise<void>;
  updateProduct: (product: Product) => Promise<void>;
  deleteProduct: (id: number) => Promise<void>;
  updateProductStock: (id: number, stockQuantity: number | null) => Promise<void>;
  applyProductDiscount: (ids: number[], percent: number) => Promise<void>;
  removeProductDiscount: (ids: number[]) => Promise<void>;

  // Orders
  updateOrderStatus: (orderId: string, status: Order["status"]) => Promise<void>;
  deleteOrderProof: (orderId: string) => Promise<void>;
  bulkDeleteOrderProofs: (orderIds: string[]) => Promise<number>;
  cleanupOldOrderProofs: (olderThanDays: number) => Promise<{ deleted_db_proofs: number; deleted_orphan_files: number; total_deleted: number }>;
  placeOrder: (data: PlaceOrderData) => Promise<string>;
  /** رفع إثبات دفع — يعيد المسار المخزن (يُمرَّر للـCheckout). */
  uploadProof: (file: File) => Promise<string>;

  // Collections
  addCollection: (collection: Omit<Collection, "id" | "slug">) => Promise<void>;
  updateCollection: (collection: Collection) => Promise<void>;
  deleteCollection: (id: string) => Promise<void>;
  toggleCollectionVisibility: (id: string) => Promise<void>;

  // Scents
  addScent: (scent: Omit<Scent, "id">) => Promise<void>;
  updateScent: (scent: Scent) => Promise<void>;
  deleteScent: (id: string) => Promise<void>;

  // Notes
  addNote: (note: Omit<Note, "id" | "pinned" | "archived">) => Promise<void>;
  updateNote: (note: Note) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  toggleNotePin: (id: string) => Promise<void>;
  toggleNoteArchive: (id: string) => Promise<void>;

  // Reviews
  addReview: (data: { author: string; product: string; productId?: number; rating: number; body: string }) => Promise<void>;
  updateReviewStatus: (id: string, status: Review["status"]) => Promise<void>;
  deleteReview: (id: string) => Promise<void>;

  // Discounts
  addDiscount: (discount: Omit<Discount, "id" | "usedCount">) => Promise<void>;
  updateDiscount: (discount: Discount) => Promise<void>;
  deleteDiscount: (id: string) => Promise<void>;

  // FAQs
  addFaq: (faq: Omit<FAQItem, "id">) => Promise<void>;
  updateFaq: (faq: FAQItem) => Promise<void>;
  deleteFaq: (id: string) => Promise<void>;
  moveFaq: (id: string, direction: "up" | "down") => Promise<void>;

  // Category cards (admin-managed categories shown on the homepage)
  addCategoryCard: (data: Omit<CategoryCardItem, "id" | "slug">) => Promise<void>;
  updateCategoryCard: (id: string, patch: Partial<CategoryCardItem>) => Promise<void>;
  archiveCategoryCard: (id: string) => Promise<void>;
  restoreCategoryCard: (id: string) => Promise<void>;
  deleteCategoryCard: (id: string) => Promise<void>;

  // Settings & System
  updateSettings: (patch: Partial<StoreSettings>) => Promise<void>;
  resetOperationalData: (password: string) => Promise<{
    deleted_orders: number;
    deleted_payments: number;
    deleted_customers: number;
    deleted_visits: number;
    deleted_proof_files: number;
  }>;

  // Customer Auth
  loginCustomer: (email: string, password: string) => Promise<boolean>;
  registerCustomer: (details: { email: string; firstName: string; lastName: string; password?: string }) => Promise<boolean>;
  updateCustomerProfile: (data: { name: string; phone?: string; email?: string }) => Promise<void>;
  logoutCustomer: () => void;
  openAuthModal: (mode?: "login" | "register") => void;
  closeAuthModal: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function usePersistentState<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(() => loadState(key, initial));
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Storage quota exceeded — keep state in memory.
    }
  }, [key, state]);
  return [state, setState] as const;
}

/** تحويل data URL إلى File (لرفع الصور عبر الـAPI بدل تخزين Base64 في الـDB). */
function dataUrlToFile(dataUrl: string): File | null {
  const match = /^data:image\/([a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  try {
    const mime = `image/${match[1] === "jpg" ? "jpeg" : match[1]}`;
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const extension = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    return new File([bytes], `upload.${extension}`, { type: mime });
  } catch {
    return null;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  // ── بيانات الكتالوج: تظهر فورًا من الـseeds ثم تُستبدل من الـAPI (لا localStorage) ──
  const [products, setProducts] = useState<Product[]>(seedProducts);
  const [collections, setCollections] = useState<Collection[]>(seedCollections);
  const [categoryCards, setCategoryCards] = useState<CategoryCardItem[]>(seedCategoryCards);
  const [faqs, setFaqs] = useState<FAQItem[]>(seedFaqs);
  const [scents, setScents] = useState<Scent[]>(seedScents);
  const [settings, setSettings] = useState<StoreSettings>(seedSettings);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);

  /** فترة استطلاع لوحة الأدمن — خفيف: طلبان (orders + customers) كل 30 ثانية أثناء تصفح الأدمن فقط. */
  const ADMIN_DASHBOARD_POLL_MS = 30_000;

  // مرآة دائمة لأحدث بيانات الأدمن للمقارنة داخل الاستطلاع
  useEffect(() => {
    latestAdminOrders.current = orders;
  }, [orders]);
  useEffect(() => {
    latestAdminCustomers.current = customers;
  }, [customers]);
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);

  // ── جلسة المستخدم ──
  const [cart, setCart] = usePersistentState<CartItem[]>("ls_cart", []);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlist, setWishlist] = usePersistentState<number[]>("ls_wishlist", []);
  const [isAdmin, setIsAdmin] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [adminDashboardReady, setAdminDashboardReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"login" | "register">("login");

  // خرائط pivots (slug العطر → id عددي، اسم المجموعة → id عددي)
  const scentDbIdsBySlug = useRef<Map<string, number>>(new Map());
  const collectionIdByName = useRef<Map<string, number>>(new Map());
  /** حارس استطلاع الأدمن: يُمنع التحديث الدوري فوق تعديل محلي جارٍ (تغيير حالة طلب...). */
  const adminOrdersMutating = useRef(false);
  /** آخر بيانات لوحة الأدمن المعروفة — للمقارنة في الاستطلاع دون إعادة إنشاء المؤقت. */
  const latestAdminOrders = useRef<Order[]>([]);
  const latestAdminCustomers = useRef<Customer[]>([]);
  useEffect(() => {
    collectionIdByName.current = new Map(collections.map((collection) => [collection.name, Number(collection.id)]));
  }, [collections]);

  /** تحميل البيانات العامة عند أول فتح — أي فشل يترك الـseeds كـfallback. */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [productsRes, collectionsRes, categoriesRes, faqsRes, settingsRes, governoratesRes, reviewsRes, scentsRes] =
          await Promise.all([
            apiPublicProducts(),
            apiPublicCollections(),
            apiPublicCategories(),
            apiPublicFaqs(),
            apiPublicSettings(),
            apiPublicGovernorates(),
            apiPublicReviews(),
            apiPublicScents(),
          ]);
        if (cancelled) return;

        const apiProducts = productsRes.data;
        setProducts(apiProducts.map(adaptProduct));
        setCollections(collectionsRes.data.map(adaptCollection));
        setCategoryCards(categoriesRes.data.map(adaptCategoryCard));
        setFaqs(faqsRes.data.map(adaptFaq));
        setSettings(adaptSettings(settingsRes.data, governoratesRes.data));
        setReviews(reviewsRes.data.map(adaptReview));

        const idMap = buildScentIdMap(apiProducts);
        for (const s of scentsRes.data) {
          idMap.set(s.slug || String(s.id), s.id);
        }
        scentDbIdsBySlug.current = idMap;
        if (scentsRes.data.length > 0) {
          setScents(scentsRes.data.map(adaptScent));
        } else {
          const scentsFromApi = apiProducts.flatMap(adaptScentFromProduct);
          if (scentsFromApi.length > 0) setScents(scentsFromApi);
        }
      } catch {
        // الـseeds تبقى — المتجر يعمل بلا API
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** استعادة الجلسة بشكل مستقل: توكن العميل لا يُختلط بتوكن الأدمن أبدًا. */
  useEffect(() => {
    let cancelled = false;
    const tasks: Promise<void>[] = [];

    if (getToken()) {
      tasks.push(
        apiMe()
          .then((res) => {
            if (cancelled) return;
            if (res.data.role === "admin") {
              setToken(null);
              return;
            }
            setCurrentUser(adaptUser(res.data));
            apiWishlist()
              .then((w) => {
                if (!cancelled) setWishlist(w.data.map((product) => product.id));
              })
              .catch(() => {});
            apiMyOrders()
              .then((o) => {
                if (!cancelled) setMyOrders(o.data.map(adaptOrder));
              })
              .catch(() => {});
          })
          .catch(() => {
            setToken(null);
            if (!cancelled) setCurrentUser(null);
          }),
      );
    }

    if (getAdminToken()) {
      tasks.push(
        apiAdminMe()
          .then((res) => {
            if (cancelled) return;
            if (res.data.role === "admin") {
              setIsAdmin(true);
            } else {
              setAdminToken(null);
              setIsAdmin(false);
            }
          })
          .catch(() => {
            setAdminToken(null);
            if (!cancelled) setIsAdmin(false);
          }),
      );
    }

    if (tasks.length === 0) {
      setSessionReady(true);
      return;
    }

    Promise.allSettled(tasks).finally(() => {
      if (!cancelled) setSessionReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  /** 401 من أي طلب — مسح الجلسة المعنية فورًا (انتهاء التوكن). */
  useEffect(() => {
    const onCustomerUnauthorized = () => {
      setToken(null);
      setCurrentUser(null);
      setMyOrders([]);
      setWishlist([]);
    };
    const onAdminUnauthorized = () => {
      setAdminToken(null);
      setIsAdmin(false);
    };
    window.addEventListener("ls:unauthorized", onCustomerUnauthorized);
    window.addEventListener("ls:admin_unauthorized", onAdminUnauthorized);
    return () => {
      window.removeEventListener("ls:unauthorized", onCustomerUnauthorized);
      window.removeEventListener("ls:admin_unauthorized", onAdminUnauthorized);
    };
  }, []);

  /** عند دخول الأدمن — تحميل تدريجي مستقل: كل قسم يظهر فور وصول رده بدون انتظار أبطأ طلب. */
  useEffect(() => {
    if (!isAdmin) {
      setAdminDashboardReady(false);
      return;
    }
    let cancelled = false;

    const ordersTask = apiAdminOrders()
      .then((res) => {
        if (!cancelled) setOrders(res.data.map(adaptOrder));
      })
      .catch(() => {});

    const customersTask = apiAdminCustomers()
      .then((res) => {
        if (!cancelled) setCustomers(res.data.map(adaptCustomer));
      })
      .catch(() => {});

    Promise.allSettled([ordersTask, customersTask]).finally(() => {
      if (!cancelled) setAdminDashboardReady(true);
    });

    apiAdminCoupons()
      .then((res) => {
        if (!cancelled) setDiscounts(res.data.map(adaptCoupon));
      })
      .catch(() => {});

    apiAdminReviews()
      .then((res) => {
        if (!cancelled) setReviews(res.data.map(adaptReview));
      })
      .catch(() => {});

    apiAdminCategories()
      .then((res) => {
        if (!cancelled) setCategoryCards(res.data.map(adaptCategoryCard));
      })
      .catch(() => {});

    apiAdminCollections()
      .then((res) => {
        if (!cancelled) setCollections(res.data.map(adaptCollection));
      })
      .catch(() => {});

    apiAdminFaqs()
      .then((res) => {
        if (!cancelled) setFaqs(res.data.map(adaptFaq));
      })
      .catch(() => {});

    apiAdminScents()
      .then((res) => {
        if (cancelled) return;
        setScents(res.data.map(adaptScent));
        for (const s of res.data) {
          scentDbIdsBySlug.current.set(s.slug || String(s.id), s.id);
        }
      })
      .catch(() => {});

    apiAdminNotes()
      .then((res) => {
        if (!cancelled) setNotes(res.data.map(adaptNote));
      })
      .catch(() => {});

    apiAdminGovernorates()
      .then((res) => {
        if (!cancelled) {
          setSettings((current) => ({
            ...current,
            delivery: { ...current.delivery, governorates: res.data.map(adaptGovernorate) },
          }));
        }
      })
      .catch(() => {});

    apiAdminSettings()
      .then((res) => {
        if (!cancelled) {
          setSettings((current) => ({
            ...current,
            mail: (res.data.mail as StoreSettings["mail"]) ?? current.mail,
          }));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  /**
   * استطلاع دوري خفيف للوحة الأدمن: يعيد جلب الطلبات + العملاء كل 30 ثانية
   * أثناء تصفح الأدمن فقط، ويحدّث الحالة في مكانها (بدون إعادة تحميل الصفحة أو
   * تغيير الـUX) عندما يصل طلب جديد أو تتغير بيانات معروضة. يتوقف:
   *  - عند إخفاء التبويب (document.hidden) ويُنعش فورًا عند العودة إليه.
   *  - أثناء عملية تعديل محلية جارية (تغيير حالة طلب) حتى لا يكتب فوقها.
   *  - عند تسجيل الخروج (إلغاء الـeffect عند isAdmin=false).
   * لا يُظهر أي فشل — تبقى آخر حالة معروفة بصمت.
   */
  useEffect(() => {
    if (!isAdmin) return;
    let disposed = false;

    const refresh = async () => {
      if (disposed || adminOrdersMutating.current) return;
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const [ordersRes, customersRes] = await Promise.all([apiAdminOrders(), apiAdminCustomers()]);
        if (disposed) return;
        const nextOrders = ordersRes.data.map(adaptOrder);
        const nextCustomers = customersRes.data.map(adaptCustomer);
        if (
          adminDashboardDataChanged(
            latestAdminOrders.current,
            latestAdminCustomers.current,
            nextOrders,
            nextCustomers,
          )
        ) {
          setOrders(nextOrders);
          setCustomers(nextCustomers);
        }
      } catch {
        // فشل استطلاع واحد لا يزعج الأدمن — يُعاد في الدورة التالية
      }
    };

    const interval = window.setInterval(refresh, ADMIN_DASHBOARD_POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      disposed = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isAdmin]);

  const refreshAdminProducts = useCallback(async () => {
    try {
      const res = await apiAdminProducts();
      setProducts(res.data.map(adaptProduct));
      scentDbIdsBySlug.current = buildScentIdMap(res.data);
    } catch {
      // تجاهل — تبقى الحالة الحالية
    }
  }, []);

  const addToCart = useCallback((product: Product, selectedScent?: string, quantity = 1, note?: string) => {
    if (!product.inStock || product.stockQuantity === 0 || quantity < 1) return;
    const cleanNote = note?.trim() || undefined;
    setCart((current) => {
      const maxStock = product.stockQuantity !== null && product.stockQuantity !== undefined ? product.stockQuantity : Infinity;
      const existingIndex = current.findIndex(
        (item) =>
          item.product.id === product.id &&
          (item.selectedScent || "") === (selectedScent || "") &&
          (item.note || "") === (cleanNote || ""),
      );
      if (existingIndex === -1) {
        return [...current, { product, selectedScent, note: cleanNote, quantity: Math.min(quantity, maxStock) }];
      }
      return current.map((item, idx) =>
        idx === existingIndex ? { ...item, quantity: Math.min(item.quantity + quantity, maxStock) } : item,
      );
    });
    setCartOpen(true);
  }, []);

  const updateCartQuantity = useCallback((productId: number, quantity: number, selectedScent?: string, note?: string) => {
    const cleanNote = note?.trim() || "";
    setCart((current) => {
      if (quantity <= 0) {
        return current.filter(
          (item) =>
            !(
              item.product.id === productId &&
              (item.selectedScent || "") === (selectedScent || "") &&
              (item.note || "") === cleanNote
            ),
        );
      }
      return current.map((item) => {
        if (
          item.product.id === productId &&
          (item.selectedScent || "") === (selectedScent || "") &&
          (item.note || "") === cleanNote
        ) {
          const maxStock =
            item.product.stockQuantity !== null && item.product.stockQuantity !== undefined
              ? item.product.stockQuantity
              : Infinity;
          return { ...item, quantity: Math.min(quantity, maxStock) };
        }
        return item;
      });
    });
  }, []);

  const removeFromCart = useCallback((productId: number, selectedScent?: string, note?: string) => {
    const cleanNote = note?.trim() || "";
    setCart((current) =>
      current.filter(
        (item) =>
          !(
            item.product.id === productId &&
            (item.selectedScent || "") === (selectedScent || "") &&
            (item.note || "") === cleanNote
          ),
      ),
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  /** Wishlist: محلي للضيف، مرتبط بالـAPI عند تسجيل الدخول (user_id من auth فقط). */
  const toggleWishlist = useCallback(
    (productId: number) => {
      const wasWished = wishlist.includes(productId);
      setWishlist((current) =>
        current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId],
      );
      if (!currentUser) return;
      apiWishlistToggle(productId)
        .then(() => apiWishlist())
        .then((res) => setWishlist(res.data.map((product) => product.id)))
        .catch(() => {
          // إرجاع الحالة عند فشل الخادم
          setWishlist((current) =>
            wasWished ? (current.includes(productId) ? current : [...current, productId]) : current.filter((id) => id !== productId),
          );
        });
    },
    [currentUser, wishlist],
  );

  // ── Auth ────────────────────────────────────────────────────────────────

  const applyAuthResult = useCallback((token: string, apiUser: Parameters<typeof adaptUser>[0]) => {
    if (apiUser.role === "admin") return;
    setToken(token);
    const user = adaptUser(apiUser);
    setCurrentUser(user);
    apiMyOrders()
      .then((o) => setMyOrders(o.data.map(adaptOrder)))
      .catch(() => {});
    apiWishlist()
      .then((w) => setWishlist(w.data.map((product) => product.id)))
      .catch(() => {});
  }, []);

  const loginCustomer = useCallback(
    async (email: string, password: string) => {
      const res = await apiLogin({ email: email.trim(), password });
      applyAuthResult(res.token, res.user);
      setAuthModalOpen(false);
      return true;
    },
    [applyAuthResult],
  );

  const registerCustomer = useCallback(
    async (details: { email: string; firstName: string; lastName: string; password?: string }) => {
      const res = await apiRegister({
        name: `${details.firstName.trim()} ${details.lastName.trim()}`.trim(),
        email: details.email.trim(),
        password: details.password ?? "",
      });
      applyAuthResult(res.token, res.user);
      setAuthModalOpen(false);
      return true;
    },
    [applyAuthResult],
  );

  const logoutCustomer = useCallback(() => {
    apiLogout().catch(() => {});
    setToken(null);
    setCurrentUser(null);
    setMyOrders([]);
    setWishlist([]);
  }, []);

  const updateCustomerProfile = useCallback(async (data: { name: string; phone?: string; email?: string }) => {
    const res = await apiUpdateProfile(data);
    setCurrentUser(adaptUser(res.data));
  }, []);

  const adminLogin = useCallback(async (email: string, password: string) => {
    const res = await apiAdminLogin({ email: email.trim(), password });
    if (res.user.role !== "admin") {
      setAdminToken(null);
      return false;
    }
    setAdminToken(res.token);
    setIsAdmin(true);
    return true;
  }, []);

  const adminLogout = useCallback(() => {
    apiAdminLogout().catch(() => {});
    setAdminToken(null);
    setIsAdmin(false);
    setAdminDashboardReady(false);
    setOrders([]);
    setCustomers([]);
    setDiscounts([]);
    setNotes([]);
  }, []);

  const resetOperationalData = useCallback(async (password: string) => {
    const res = await apiAdminResetOperationalData(password);
    setOrders([]);
    setCustomers([]);
    setReviews([]);
    setProducts((current) => current.map((p) => ({ ...p, viewsCount: 0 })));
    setDiscounts((current) => current.map((d) => ({ ...d, usedCount: 0 })));
    return res.summary;
  }, []);

  const openAuthModal = useCallback((mode: "login" | "register" = "login") => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  // ── Checkout ────────────────────────────────────────────────────────────

  const uploadProof = useCallback(async (file: File) => {
    const res = await apiUploadProof(file);
    return res.proof_path;
  }, []);

  const deleteOrderProof = useCallback(
    async (orderId: string) => {
      const target = orders.find((order) => order.id === orderId);
      if (!target?.paymentId) return;
      await apiAdminDeletePaymentProof(target.paymentId);
      setOrders((current) =>
        current.map((order) => (order.id === orderId ? { ...order, paymentScreenshot: undefined } : order)),
      );
    },
    [orders],
  );

  const bulkDeleteOrderProofs = useCallback(
    async (orderIds: string[]) => {
      const idSet = new Set(orderIds);
      const paymentIds = orders
        .filter((order) => idSet.has(order.id) && order.paymentId && order.paymentScreenshot)
        .map((order) => order.paymentId as number);
      if (paymentIds.length === 0) return 0;

      const res = await apiAdminBulkDeletePaymentProofs(paymentIds);
      setOrders((current) =>
        current.map((order) => (idSet.has(order.id) ? { ...order, paymentScreenshot: undefined } : order)),
      );
      return res.deleted_count;
    },
    [orders],
  );

  const cleanupOldOrderProofs = useCallback(async (olderThanDays: number) => {
    const res = await apiAdminCleanupPaymentProofs(olderThanDays);
    const fresh = await apiAdminOrders();
    setOrders(fresh.data.map(adaptOrder));
    return res;
  }, []);

  const placeOrder = useCallback(
    async (data: PlaceOrderData): Promise<string> => {
      const governorateEntry = settings.delivery.governorates.find((gov) => gov.name === data.governorate);
      const payload: CheckoutPayload = {
        items: (data.orderedItems ?? []).map((item) => ({
          product_id: item.productId,
          quantity: item.quantity,
          scent_name: item.selectedScent,
          customer_note: item.customerNote,
        })),
        customer: {
          name: data.customer,
          email: data.email,
          phone: data.phone,
          secondary_phone: data.secondaryPhone,
          city: data.city,
          district: data.district,
          street_address: data.streetAddress,
        },
        payment_method: (data.paymentMethod === "vodafone" ? "vodafone" : "instapay") as CheckoutPayload["payment_method"],
        // المحافظة تُرسل بالاسم الإنجليزي لمطابقة جدول المحافظات (الشحن من السيرفر)
        governorate: governorateEntry?.nameEn ?? data.governorate,
        coupon_code: data.discountCode,
        notes: data.notes,
        proof_path: data.proofPath,
        idempotency_key: data.idempotencyKey,
      };

      const res = await apiCheckout(payload);
      const order = adaptOrder(res.data);
      if (isAdmin) {
        setOrders((current) => [order, ...current]);
      }
      setMyOrders((current) => [order, ...current]);
      return order.id;
    },
    [settings, isAdmin],
  );

  // ── Orders ──────────────────────────────────────────────────────────────

  const updateOrderStatus = useCallback(
    async (orderId: string, status: Order["status"]) => {
      const target = orders.find((order) => order.id === orderId);
      if (!target?.dbId) return;
      adminOrdersMutating.current = true;
      try {
        const res = await apiAdminUpdateOrderStatus(target.dbId, status.toLowerCase());
        const updated = adaptOrder(res.data);
        setOrders((current) => current.map((order) => (order.id === orderId ? { ...updated, dbId: target.dbId } : order)));
      } catch {
        // انتقال مرفوض (409) — نعيد التحميل لعرض الحالة الصحيحة
        apiAdminOrders()
          .then((res) => setOrders(res.data.map(adaptOrder)))
          .catch(() => {});
      } finally {
        adminOrdersMutating.current = false;
      }
    },
    [orders],
  );

  // ── Products (Admin) ────────────────────────────────────────────────────

  /** رفع صور data-URL إلى الـStorage والعودة بمسارات قابلة للعرض. */
  const persistImages = useCallback(async (images: string[]): Promise<string[]> => {
    const persisted: string[] = [];
    for (const src of images) {
      if (!src) continue;
      if (src.startsWith("data:")) {
        const file = dataUrlToFile(src);
        if (!file) continue;
        try {
          const { path } = await apiAdminUploadProductImage(file);
          persisted.push(`/storage/${path}`);
        } catch {
          // صورة واحدة فشلت — نتخطاها
        }
      } else {
        persisted.push(src);
      }
    }
    return persisted;
  }, []);

  const addProduct = useCallback(
    async (product: Omit<Product, "id" | "slug">) => {
      const category = categoryCards.find((card) => card.name === product.category);
      if (!category) return;
      const images = (await persistImages(product.images?.length ? product.images : [product.image])).slice(0, 4);
      const scents = [
        ...new Set(
          (product.availableScents ?? [])
            .map((variant) => scentDbIdsBySlug.current.get(variant.id))
            .filter((id): id is number => typeof id === "number"),
        ),
      ];
      const collections = [
        ...new Set(
          (product.collections ?? [])
            .map((name) => collectionIdByName.current.get(name))
            .filter((id): id is number => typeof id === "number"),
        ),
      ];

      const payload = {
        category_id: Number(category.id),
        name: product.name,
        subtitle: product.subtitle,
        description: product.description,
        price: product.price,
        original_price: product.originalPrice ?? null,
        discount_percent: product.discountPercent ?? null,
        image: images[0] ?? null,
        images,
        is_featured: product.featured ?? false,
        is_box: Boolean(product.isBox),
        box_items_count: product.isBox ? (product.boxItemsCount ?? 4) : null,
        allow_customer_notes: product.allowCustomerNotes !== false,
        customer_notes_placeholder: product.customerNotesPlaceholder ?? null,
        stock_quantity: product.stockQuantity !== undefined ? product.stockQuantity : (product.inStock ? null : 0),
        burn_time: product.burnTime ?? null,
        ingredients: product.ingredients,
        how_to_use: product.howToUse,
        safety: product.safety,
        notes: product.notes,
        scents,
        collections,
      };

      try {
        const res = await apiAdminCreateProduct(payload);
        setProducts((current) => [adaptProduct(res.data), ...current]);
      } catch {
        // فشل الإنشاء — لا تغيير
      }
    },
    [categoryCards, persistImages],
  );

  const updateProduct = useCallback(
    async (product: Product) => {
      const category = categoryCards.find((card) => card.name === product.category);
      const images = (await persistImages(product.images?.length ? product.images : [product.image])).slice(0, 4);
      const scents = [
        ...new Set(
          (product.availableScents ?? [])
            .map((variant) => scentDbIdsBySlug.current.get(variant.id))
            .filter((id): id is number => typeof id === "number"),
        ),
      ];
      const collections = [
        ...new Set(
          (product.collections ?? [])
            .map((name) => collectionIdByName.current.get(name))
            .filter((id): id is number => typeof id === "number"),
        ),
      ];

      const payload = {
        name: product.name,
        subtitle: product.subtitle,
        description: product.description,
        price: product.price,
        original_price: product.originalPrice ?? null,
        discount_percent: product.discountPercent ?? null,
        image: images[0] ?? null,
        images,
        is_featured: product.featured ?? false,
        is_box: Boolean(product.isBox),
        box_items_count: product.isBox ? (product.boxItemsCount ?? 4) : null,
        allow_customer_notes: product.allowCustomerNotes !== false,
        customer_notes_placeholder: product.customerNotesPlaceholder ?? null,
        stock_quantity: product.stockQuantity !== undefined ? product.stockQuantity : (product.inStock ? null : 0),
        burn_time: product.burnTime ?? null,
        ingredients: product.ingredients,
        how_to_use: product.howToUse,
        safety: product.safety,
        notes: product.notes,
        ...(category ? { category_id: Number(category.id) } : {}),
        scents,
        collections,
      };

      try {
        const res = await apiAdminUpdateProduct(product.id, payload);
        const updated = adaptProduct(res.data);
        setProducts((current) => current.map((item) => (item.id === product.id ? updated : item)));
      } catch {
        // فشل التحديث — لا تغيير
      }
    },
    [categoryCards, persistImages],
  );

  const deleteProduct = useCallback(async (id: number) => {
    try {
      await apiAdminDeleteProduct(id);
      setProducts((current) => current.filter((product) => product.id !== id));
    } catch {
      // فشل الحذف
    }
  }, []);

  const applyProductDiscount = useCallback(
    async (ids: number[], percent: number) => {
      try {
        await apiAdminApplyDiscount(ids, percent);
        await refreshAdminProducts();
      } catch {
        // فشل — تبقى الحالة
      }
    },
    [refreshAdminProducts],
  );

  const removeProductDiscount = useCallback(
    async (ids: number[]) => {
      try {
        await apiAdminRemoveDiscount(ids);
        await refreshAdminProducts();
      } catch {
        // فشل
      }
    },
    [refreshAdminProducts],
  );

  // ── Collections (Admin) ─────────────────────────────────────────────────

  const addCollection = useCallback(
    async (col: Omit<Collection, "id" | "slug">) => {
      const image = (await persistImages(col.image ? [col.image] : []))[0] ?? null;
      const product_ids = products
        .filter((p) => (col.productSlugs ?? []).includes(p.slug))
        .map((p) => p.id);
      const res = await apiAdminCreateCollection({
        name: col.name,
        type: col.type.toLowerCase(),
        description: col.description,
        image,
        accent: col.accent,
        is_visible: col.visible,
        display_order: col.displayOrder,
        product_ids,
      });
      setCollections((current) => [...current, adaptCollection(res.data)]);
    },
    [persistImages, products],
  );

  const updateCollection = useCallback(
    async (col: Collection) => {
      const image = (await persistImages(col.image ? [col.image] : []))[0] ?? null;
      const product_ids = products
        .filter((p) => (col.productSlugs ?? []).includes(p.slug))
        .map((p) => p.id);
      const res = await apiAdminUpdateCollection(Number(col.id), {
        name: col.name,
        type: col.type.toLowerCase(),
        description: col.description,
        image,
        accent: col.accent,
        is_visible: col.visible,
        display_order: col.displayOrder,
        product_ids,
      });
      setCollections((current) =>
        current.map((item) => (String(item.id) === String(col.id) ? adaptCollection(res.data) : item)),
      );
    },
    [persistImages, products],
  );

  const deleteCollection = useCallback(async (id: string) => {
    try {
      await apiAdminDeleteCollection(Number(id));
      setCollections((current) => current.filter((item) => String(item.id) !== String(id)));
      await refreshAdminProducts();
    } catch {
      // فشل
    }
  }, [refreshAdminProducts]);

  const toggleCollectionVisibility = useCallback(async (id: string) => {
    try {
      const res = await apiAdminToggleCollectionVisibility(Number(id));
      setCollections((current) =>
        current.map((item) => (String(item.id) === String(id) ? adaptCollection(res.data) : item)),
      );
    } catch {
      // فشل
    }
  }, []);

  // ── Scents (Admin API) ──────────────────────────────────────────────────

  const addScent = useCallback(async (scent: Omit<Scent, "id">) => {
    const res = await apiAdminCreateScent({
      name: scent.name,
      description: scent.description ?? null,
      is_active: scent.active,
    });
    const adapted = adaptScent(res.data);
    scentDbIdsBySlug.current.set(adapted.id, res.data.id);
    setScents((current) => [...current, adapted]);
  }, []);

  const updateScent = useCallback(async (scent: Scent) => {
    const dbId = scentDbIdsBySlug.current.get(scent.id);
    if (!dbId) return;
    const res = await apiAdminUpdateScent(dbId, {
      name: scent.name,
      description: scent.description ?? null,
      is_active: scent.active,
    });
    const adapted = adaptScent(res.data);
    if (adapted.id !== scent.id) {
      scentDbIdsBySlug.current.delete(scent.id);
    }
    scentDbIdsBySlug.current.set(adapted.id, res.data.id);
    setScents((current) => current.map((item) => (item.id === scent.id ? adapted : item)));
    setProducts((current) =>
      current.map((product) =>
        product.availableScents
          ? {
              ...product,
              availableScents: product.availableScents.map((variant) =>
                variant.id === scent.id
                  ? { ...variant, id: adapted.id, name: adapted.name, available: adapted.active }
                  : variant,
              ),
            }
          : product,
      ),
    );
  }, []);

  const deleteScent = useCallback(async (id: string) => {
    const dbId = scentDbIdsBySlug.current.get(id);
    if (dbId) {
      await apiAdminDeleteScent(dbId);
      scentDbIdsBySlug.current.delete(id);
    }
    setScents((current) => current.filter((item) => item.id !== id));
    setProducts((current) =>
      current.map((product) =>
        product.availableScents
          ? { ...product, availableScents: product.availableScents.filter((variant) => variant.id !== id) }
          : product,
      ),
    );
  }, []);

  // ── Notes (Admin API) ───────────────────────────────────────────────────

  const addNote = useCallback(async (note: Omit<Note, "id" | "pinned" | "archived">) => {
    const res = await apiAdminCreateNote({
      title: note.title,
      description: note.description,
      color: note.color,
    });
    setNotes((current) => [adaptNote(res.data), ...current]);
  }, []);

  const updateNote = useCallback(async (note: Note) => {
    const res = await apiAdminUpdateNote(Number(note.id), {
      title: note.title,
      description: note.description,
      color: note.color,
    });
    const adapted = adaptNote(res.data);
    setNotes((current) => current.map((item) => (item.id === note.id ? adapted : item)));
  }, []);

  const deleteNote = useCallback(async (id: string) => {
    await apiAdminDeleteNote(Number(id));
    setNotes((current) => current.filter((item) => item.id !== id));
  }, []);

  const toggleNotePin = useCallback(async (id: string) => {
    const res = await apiAdminToggleNotePin(Number(id));
    const adapted = adaptNote(res.data);
    setNotes((current) => current.map((item) => (item.id === id ? adapted : item)));
  }, []);

  const toggleNoteArchive = useCallback(async (id: string) => {
    const res = await apiAdminToggleNoteArchive(Number(id));
    const adapted = adaptNote(res.data);
    setNotes((current) => current.map((item) => (item.id === id ? adapted : item)));
  }, []);

  // ── Reviews ─────────────────────────────────────────────────────────────

  const updateProductStock = useCallback(async (id: number, stockQuantity: number | null) => {
    const res = await apiAdminUpdateStock(id, stockQuantity);
    const updated = adaptProduct(res.data);
    setProducts((current) => current.map((product) => (product.id === id ? updated : product)));
  }, []);

  const addReview = useCallback(
    async (data: { author: string; product: string; productId?: number; rating: number; body: string }) => {
      if (!currentUser) {
        throw new Error("Please sign in to submit a review.");
      }
      if (!data.productId) {
        throw new Error("Please select a product to review.");
      }
      const res = await apiCreateReview({ product_id: data.productId, rating: data.rating, body: data.body });
      const review = adaptReview(res.data);
      setReviews((current) => [review, ...current]);
    },
    [currentUser],
  );

  const updateReviewStatus = useCallback(async (id: string, status: Review["status"]) => {
    try {
      const res = await apiAdminModerateReview(Number(id), status.toLowerCase() as "pending" | "approved" | "hidden");
      const updated = adaptReview(res.data);
      setReviews((current) => current.map((review) => (String(review.id) === String(id) ? updated : review)));
    } catch {
      // فشل
    }
  }, []);

  const deleteReview = useCallback(async (id: string) => {
    try {
      await apiAdminDeleteReview(Number(id));
      setReviews((current) => current.filter((review) => String(review.id) !== String(id)));
    } catch {
      // فشل
    }
  }, []);

  // ── Discounts (Admin) ───────────────────────────────────────────────────

  const couponPayload = (discount: Omit<Discount, "id" | "usedCount"> | Discount) => ({
    code: discount.code,
    type: discount.type,
    value: discount.value,
    expires_at: discount.expiresAt ?? null,
    usage_limit: discount.usageLimit ?? null,
    min_order: discount.minOrder ?? null,
    applies_to: discount.appliesTo,
    product_ids: discount.productIds,
    collection_ids: discount.collectionIds.map(Number).filter((id) => Number.isFinite(id)),
    is_active: discount.active,
  });

  const addDiscount = useCallback(async (discount: Omit<Discount, "id" | "usedCount">) => {
    try {
      const res = await apiAdminCreateCoupon(couponPayload(discount));
      setDiscounts((current) => [adaptCoupon(res.data), ...current]);
    } catch {
      // فشل
    }
  }, []);

  const updateDiscount = useCallback(async (discount: Discount) => {
    try {
      const res = await apiAdminUpdateCoupon(Number(discount.id), couponPayload(discount));
      setDiscounts((current) =>
        current.map((item) => (String(item.id) === String(discount.id) ? adaptCoupon(res.data) : item)),
      );
    } catch {
      // فشل
    }
  }, []);

  const deleteDiscount = useCallback(async (id: string) => {
    try {
      await apiAdminDeleteCoupon(Number(id));
      setDiscounts((current) => current.filter((item) => String(item.id) !== String(id)));
    } catch {
      // فشل
    }
  }, []);

  // ── FAQs (Admin) ────────────────────────────────────────────────────────

  const faqPayload = (faq: Omit<FAQItem, "id">) => ({
    title_en: faq.titleEn,
    title_ar: faq.titleAr,
    steps_en: faq.stepsEn,
    steps_ar: faq.stepsAr,
    icon: faq.icon ?? null,
    display_order: faq.displayOrder ?? 0,
    is_visible: faq.visible ?? true,
  });

  const addFaq = useCallback(async (faq: Omit<FAQItem, "id">) => {
    try {
      const res = await apiAdminCreateFaq(faqPayload(faq));
      setFaqs((current) => [...current, adaptFaq(res.data)]);
    } catch {
      // فشل
    }
  }, []);

  const updateFaq = useCallback(async (faq: FAQItem) => {
    try {
      const res = await apiAdminUpdateFaq(Number(faq.id), faqPayload(faq));
      setFaqs((current) => current.map((item) => (String(item.id) === String(faq.id) ? adaptFaq(res.data) : item)));
    } catch {
      // فشل
    }
  }, []);

  const deleteFaq = useCallback(async (id: string) => {
    try {
      await apiAdminDeleteFaq(Number(id));
      setFaqs((current) => current.filter((item) => String(item.id) !== String(id)));
    } catch {
      // فشل
    }
  }, []);

  const moveFaq = useCallback(async (id: string, direction: "up" | "down") => {
    try {
      await apiAdminMoveFaq(Number(id), direction);
      const res = await apiAdminFaqs();
      setFaqs(res.data.map(adaptFaq));
    } catch {
      // فشل
    }
  }, []);

  // ── Category Cards (Admin) ──────────────────────────────────────────────

  const addCategoryCard = useCallback(
    async (data: Omit<CategoryCardItem, "id" | "slug">) => {
      const image = (await persistImages(data.image ? [data.image] : []))[0] ?? null;
      try {
        const res = await apiAdminCreateCategory({ name: data.name, copy: data.copy, image });
        setCategoryCards((current) => [...current, adaptCategoryCard(res.data)]);
      } catch {
        // فشل
      }
    },
    [persistImages],
  );

  const updateCategoryCard = useCallback(
    async (id: string, patch: Partial<CategoryCardItem>) => {
      const image = patch.image !== undefined ? ((await persistImages(patch.image ? [patch.image] : []))[0] ?? null) : undefined;
      try {
        const payload: Record<string, unknown> = {};
        if (patch.name !== undefined) payload.name = patch.name;
        if (patch.copy !== undefined) payload.copy = patch.copy;
        if (patch.image !== undefined) payload.image = image;
        const res = await apiAdminUpdateCategory(Number(id), payload);
        setCategoryCards((current) =>
          current.map((card) => (String(card.id) === String(id) ? adaptCategoryCard(res.data) : card)),
        );
        // المنتجات تتبع الفئة تلقائيًا عبر category_id في الـDB — لا تعديل يدوي
      } catch {
        // فشل
      }
    },
    [persistImages],
  );

  const archiveCategoryCard = useCallback(async (id: string) => {
    try {
      const res = await apiAdminArchiveCategory(Number(id));
      setCategoryCards((current) =>
        current.map((card) => (String(card.id) === String(id) ? adaptCategoryCard(res.data) : card)),
      );
    } catch {
      // فشل
    }
  }, []);

  const restoreCategoryCard = useCallback(async (id: string) => {
    try {
      const res = await apiAdminRestoreCategory(Number(id));
      setCategoryCards((current) =>
        current.map((card) => (String(card.id) === String(id) ? adaptCategoryCard(res.data) : card)),
      );
    } catch {
      // فشل
    }
  }, []);

  const deleteCategoryCard = useCallback(async (id: string) => {
    await apiAdminDeleteCategory(Number(id));
    setCategoryCards((current) => current.filter((card) => String(card.id) !== String(id)));
  }, []);

  // ── Settings (Admin) ────────────────────────────────────────────────────

  /** دمج الإعدادات الجديدة مع المحافظات الحالية (المحافظات جدول مستقل). */
  const updateSettings = useCallback(
    async (patch: Partial<StoreSettings>) => {
      const apiPatch: Record<string, unknown> = {};
      const currentGovernorates = settings.delivery.governorates;

      if (patch.contact !== undefined) apiPatch.contact = patch.contact;
      if (patch.payment !== undefined) apiPatch.payment = patch.payment;
      if (patch.policies !== undefined) apiPatch.policies = patch.policies;
      if (patch.mail !== undefined) apiPatch.mail = patch.mail;

      if (patch.homepage !== undefined) {
        const homepage = { ...patch.homepage };
        if (typeof homepage.bannerImage === "string" && homepage.bannerImage.startsWith("data:")) {
          const file = dataUrlToFile(homepage.bannerImage);
          if (file) {
            try {
              const { path } = await apiAdminUploadProductImage(file);
              homepage.bannerImage = `/storage/${path}`;
            } catch {
              homepage.bannerImage = "";
            }
          }
        }
        apiPatch.homepage = homepage;
      }

      // delivery: فصل المحافظات (جدول مستقل) — التحديث عبر endpoints مخصصة
      let governoratesToSync: GovernorateDelivery[] | undefined;
      if (patch.delivery !== undefined) {
        const { governorates, ...rest } = patch.delivery;
        apiPatch.delivery = rest;
        governoratesToSync = governorates;
      }

      try {
        if (Object.keys(apiPatch).length > 0) {
          const res = await apiAdminUpdateSettings(apiPatch);
          const apiSettings = res.data;
          setSettings((current) => ({
            ...current,
            contact: { ...current.contact, ...(apiSettings.contact ?? {}) },
            delivery: { ...current.delivery, ...(apiSettings.delivery ?? {}), governorates: current.delivery.governorates },
            payment: { ...current.payment, ...(apiSettings.payment ?? {}) },
            homepage: { ...current.homepage, ...(apiSettings.homepage ?? {}) },
            policies: { ...current.policies, ...(apiSettings.policies ?? {}) },
            mail: current.mail,
          }));
        }

        if (governoratesToSync !== undefined) {
          await syncGovernorates(currentGovernorates, governoratesToSync);
          const govs = await apiPublicGovernorates();
          setSettings((current) => ({ ...current, delivery: { ...current.delivery, governorates: govs.data.map(adaptGovernorate) } }));
        }
      } catch {
        // فشل الحفظ — تبقى الحالة
      }
    },
    [settings],
  );

  const syncGovernorates = useCallback(
    async (before: GovernorateDelivery[], after: GovernorateDelivery[]) => {
      const beforeIds = new Set(before.map((gov) => gov.id));
      const afterIds = new Set(after.map((gov) => gov.id));

      // محذوفة
      for (const gov of before) {
        if (!afterIds.has(gov.id) && /^\d+$/.test(gov.id)) {
          try {
            await apiAdminDeleteGovernorate(Number(gov.id));
          } catch {
            // تجاهل
          }
        }
      }

      for (const gov of after) {
        const parts = gov.name.split(" / ");
        const nameEn = (parts[0] ?? gov.nameEn ?? gov.name).trim();
        const nameAr = parts.length > 1 ? parts.slice(1).join(" / ").trim() : nameEn;
        if (beforeIds.has(gov.id)) {
          // تحديث قائمة
          try {
            await apiAdminUpdateGovernorate(Number(gov.id), {
              name_en: gov.nameEn ?? nameEn,
              name_ar: nameAr,
              shipping_cost: gov.cost,
            });
          } catch {
            // تجاهل
          }
        } else {
          // جديدة (id مؤقت)
          try {
            await apiAdminCreateGovernorate({
              name_en: gov.nameEn ?? nameEn,
              name_ar: nameAr,
              shipping_cost: gov.cost,
            });
          } catch {
            // تجاهل
          }
        }
      }
    },
    [],
  );

  const cartTotal = useMemo(
    () => cart.reduce((total, item) => total + item.product.price * item.quantity, 0),
    [cart],
  );

  const value = useMemo(
    () => ({
      products,
      collections,
      orders,
      myOrders,
      customers,
      reviews,
      scents,
      notes,
      discounts,
      faqs,
      categoryCards,
      settings,
      cart,
      cartOpen,
      wishlist,
      isAdmin,
      sessionReady,
      adminDashboardReady,
      currentUser,
      authModalOpen,
      authModalMode,
      cartTotal,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      setCartOpen,
      toggleWishlist,
      adminLogin,
      adminLogout,
      addProduct,
      updateProduct,
      deleteProduct,
      updateProductStock,
      applyProductDiscount,
      removeProductDiscount,
      updateOrderStatus,
      deleteOrderProof,
      bulkDeleteOrderProofs,
      cleanupOldOrderProofs,
      placeOrder,
      uploadProof,
      addCollection,
      updateCollection,
      deleteCollection,
      toggleCollectionVisibility,
      addScent,
      updateScent,
      deleteScent,
      addNote,
      updateNote,
      deleteNote,
      toggleNotePin,
      toggleNoteArchive,
      addReview,
      updateReviewStatus,
      deleteReview,
      addDiscount,
      updateDiscount,
      deleteDiscount,
      addFaq,
      updateFaq,
      deleteFaq,
      moveFaq,
      addCategoryCard,
      updateCategoryCard,
      archiveCategoryCard,
      restoreCategoryCard,
      deleteCategoryCard,
      updateSettings,
      resetOperationalData,
      loginCustomer,
      registerCustomer,
      updateCustomerProfile,
      logoutCustomer,
      openAuthModal,
      closeAuthModal,
    }),
    [
      products,
      collections,
      orders,
      myOrders,
      customers,
      reviews,
      scents,
      notes,
      discounts,
      faqs,
      categoryCards,
      settings,
      cart,
      cartOpen,
      wishlist,
      isAdmin,
      sessionReady,
      adminDashboardReady,
      currentUser,
      authModalOpen,
      authModalMode,
      cartTotal,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      setCartOpen,
      toggleWishlist,
      adminLogin,
      adminLogout,
      addProduct,
      updateProduct,
      deleteProduct,
      updateProductStock,
      applyProductDiscount,
      removeProductDiscount,
      updateOrderStatus,
      deleteOrderProof,
      bulkDeleteOrderProofs,
      cleanupOldOrderProofs,
      placeOrder,
      uploadProof,
      addCollection,
      updateCollection,
      deleteCollection,
      toggleCollectionVisibility,
      addScent,
      updateScent,
      deleteScent,
      addNote,
      updateNote,
      deleteNote,
      toggleNotePin,
      toggleNoteArchive,
      addReview,
      updateReviewStatus,
      deleteReview,
      addDiscount,
      updateDiscount,
      deleteDiscount,
      addFaq,
      updateFaq,
      deleteFaq,
      moveFaq,
      addCategoryCard,
      updateCategoryCard,
      archiveCategoryCard,
      restoreCategoryCard,
      deleteCategoryCard,
      updateSettings,
      resetOperationalData,
      loginCustomer,
      registerCustomer,
      updateCustomerProfile,
      logoutCustomer,
      openAuthModal,
      closeAuthModal,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used inside StoreProvider");
  return context;
}
