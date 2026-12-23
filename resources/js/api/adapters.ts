/**
 * Adapters — تحويل أشكال الـAPI (Laravel Resources) إلى أنواع الـFrontend.
 *
 * قاعدة: لا نكسر الـAPI لصالح مكوّن واحد — التحويل يتم هنا.
 * الصور: الـDB لا يحمل URLs خارجية (قرار مرحلة الـDatabase) — عند غياب الصورة
 * من الـAPI نرجع لخريطة catalog المحلية بنفس الـslug (بيانات عرض فقط، ليست Business Logic).
 */
import { collections as seedCollections, products as seedProducts, seedCategoryCards, seedSettings } from "../data/catalog";
import type {
  CategoryCardItem,
  Collection,
  Customer,
  Discount,
  FAQItem,
  GovernorateDelivery,
  Note,
  Order,
  OrderItemDetail,
  PaymentMethod,
  Product,
  ProductBadge,
  Review,
  Scent,
  ScentVariant,
  StoreSettings,
  UserAccount,
} from "../types";
import type {
  ApiCategory,
  ApiCollection,
  ApiCoupon,
  ApiFaq,
  ApiGovernorate,
  ApiNote,
  ApiOrder,
  ApiProduct,
  ApiReview,
  ApiScent,
  ApiSettings,
  ApiUser,
} from "./endpoints";

const catalogBySlug = new Map(seedProducts.map((product) => [product.slug, product]));
const catalogCollectionBySlug = new Map(seedCollections.map((collection) => [collection.slug, collection]));
const catalogCategoryBySlug = new Map(seedCategoryCards.map((card) => [card.slug, card]));

/** صورة من الـAPI أو fallback من catalog (نفس الـslug) — تحافظ على UI الحالي. */
function resolveImage(apiValue: string | null | undefined, slug: string): string {
  if (apiValue) return apiValue;
  const fallback = catalogBySlug.get(slug)?.image ?? catalogCategoryBySlug.get(slug)?.image;
  return fallback ?? "";
}

function toNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  return Number(value);
}

function capitalize(value?: string | null): string {
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** اشتقاق badge للعرض من بيانات الـDB (لا عمود badge في التصميم — قرار موثق). */
function deriveBadge(product: ApiProduct): ProductBadge | undefined {
  if (product.discount_percent !== null && product.discount_percent !== undefined && toNumber(product.discount_percent) > 0) {
    return "Sale";
  }
  if (product.is_featured) return "Best Seller";
  return undefined;
}

export function adaptProduct(apiProduct: ApiProduct): Product {
  const slug = apiProduct.slug;
  const images = (apiProduct.images ?? []).map((image) => image.path).filter(Boolean);
  const mainImage = resolveImage(apiProduct.image ?? images[0], slug);
  const stock = apiProduct.stock_quantity;

  const availableScents: ScentVariant[] | undefined = apiProduct.scents?.length
    ? apiProduct.scents.map((scent) => ({
        id: scent.slug || String(scent.id),
        name: scent.name,
        description: scent.description ?? undefined,
        available: scent.is_active !== false && (scent.is_available ?? true),
        priceAdjustment: toNumber(scent.price_adjustment),
        image: scent.image ?? undefined,
      }))
    : undefined;

  return {
    id: apiProduct.id,
    slug,
    name: apiProduct.name,
    subtitle: apiProduct.subtitle ?? "",
    category: (apiProduct.category?.name ?? "") as Product["category"],
    price: toNumber(apiProduct.price),
    originalPrice: apiProduct.original_price != null ? toNumber(apiProduct.original_price) : undefined,
    discountPercent: apiProduct.discount_percent != null ? toNumber(apiProduct.discount_percent) : undefined,
    rating: toNumber(apiProduct.rating) || 0,
    reviews: apiProduct.reviews_count || 0,
    badge: deriveBadge(apiProduct),
    image: mainImage,
    images: images.length ? images : mainImage ? [mainImage] : [],
    description: apiProduct.description ?? "",
    notes: apiProduct.notes ?? { top: [], heart: [], base: [] },
    availableScents,
    burnTime: apiProduct.burn_time ?? undefined,
    ingredients: apiProduct.ingredients ?? "",
    howToUse: apiProduct.how_to_use ?? "",
    safety: apiProduct.safety ?? "",
    inStock: stock === null ? true : stock > 0,
    stockQuantity: stock,
    viewsCount: apiProduct.views_count ?? 0,
    collections: (apiProduct.collections ?? []).map((collection) => collection.name),
    featured: apiProduct.is_featured,
    isBox: Boolean(apiProduct.is_box),
    boxItemsCount: apiProduct.box_items_count ?? null,
    allowCustomerNotes: apiProduct.allow_customer_notes !== false,
    customerNotesPlaceholder: apiProduct.customer_notes_placeholder ?? undefined,
  };
}

export function adaptCollection(apiCollection: ApiCollection): Collection {
  const slug = apiCollection.slug;
  return {
    id: String(apiCollection.id),
    slug,
    name: apiCollection.name,
    type: capitalize(apiCollection.type) as Collection["type"],
    description: apiCollection.description ?? "",
    image: apiCollection.image ?? catalogCollectionBySlug.get(slug)?.image ?? "",
    accent: apiCollection.accent ?? "#C9184A",
    productSlugs: (apiCollection.products ?? []).map((product) => product.slug),
    visible: apiCollection.is_visible,
    displayOrder: apiCollection.display_order,
  };
}

export function adaptCategoryCard(apiCategory: ApiCategory): CategoryCardItem {
  return {
    id: String(apiCategory.id),
    name: apiCategory.name,
    copy: apiCategory.copy ?? "",
    image: apiCategory.image ?? catalogCategoryBySlug.get(apiCategory.slug)?.image ?? "",
    slug: apiCategory.slug,
    archived: apiCategory.is_archived,
  };
}

export function adaptFaq(apiFaq: ApiFaq): FAQItem {
  return {
    id: String(apiFaq.id),
    titleEn: apiFaq.title_en,
    titleAr: apiFaq.title_ar,
    stepsEn: apiFaq.steps_en ?? [],
    stepsAr: apiFaq.steps_ar ?? [],
    icon: apiFaq.icon ?? undefined,
    displayOrder: apiFaq.display_order,
    visible: apiFaq.is_visible ?? true,
  };
}

export function adaptScent(scent: ApiScent): Scent {
  return {
    id: scent.slug || String(scent.id),
    name: scent.name,
    description: scent.description ?? undefined,
    active: scent.is_active,
  };
}

export function adaptNote(note: ApiNote): Note {
  return {
    id: String(note.id),
    title: note.title,
    description: note.description ?? "",
    color: note.color,
    date: (note.created_at ?? new Date().toISOString()).slice(0, 10),
    pinned: note.is_pinned,
    archived: note.is_archived,
  };
}

export function adaptScentFromProduct(apiProduct: ApiProduct): Scent[] {
  return (apiProduct.scents ?? []).map((scent) => ({
    id: scent.slug || String(scent.id),
    name: scent.name,
    description: scent.description ?? undefined,
    active: scent.is_active,
  }));
}

export function adaptGovernorate(apiGovernorate: ApiGovernorate): GovernorateDelivery {
  return {
    id: String(apiGovernorate.id),
    name: `${apiGovernorate.name_en} / ${apiGovernorate.name_ar}`,
    nameEn: apiGovernorate.name_en,
    cost: toNumber(apiGovernorate.shipping_cost),
  };
}

export function adaptSettings(apiSettings: ApiSettings, governorates: ApiGovernorate[]): StoreSettings {
  const delivery = (apiSettings.delivery ?? {}) as Partial<StoreSettings["delivery"]>;
  return {
    contact: { ...seedSettings.contact, ...(apiSettings.contact ?? {}) },
    delivery: {
      defaultShippingCost: toNumber(delivery.defaultShippingCost ?? seedSettings.delivery.defaultShippingCost),
      freeShippingAbove: delivery.freeShippingAbove !== undefined && delivery.freeShippingAbove !== null
        ? toNumber(delivery.freeShippingAbove)
        : undefined,
      governorates: governorates.map(adaptGovernorate),
    },
    payment: { ...seedSettings.payment, ...(apiSettings.payment ?? {}) },
    homepage: { ...seedSettings.homepage, ...(apiSettings.homepage ?? {}) },
    policies: { ...seedSettings.policies, ...(apiSettings.policies ?? {}) },
  };
}

export function adaptOrder(apiOrder: ApiOrder): Order {
  const orderedItems: OrderItemDetail[] = (apiOrder.items ?? []).map((item) => ({
    productId: item.product_id ?? 0,
    productName: item.product_name,
    selectedScent: item.scent_name ?? undefined,
    customerNote: item.customer_note ?? undefined,
    quantity: item.quantity,
    unitPrice: toNumber(item.unit_price),
    image: item.image_path ?? undefined,
  }));
  const payment = apiOrder.payments?.[0];

  return {
    id: apiOrder.order_number,
    dbId: apiOrder.id,
    customer: apiOrder.customer_name,
    email: apiOrder.customer_email ?? undefined,
    phone: apiOrder.customer_phone ?? undefined,
    secondaryPhone: apiOrder.customer_secondary_phone ?? undefined,
    governorate: apiOrder.governorate_name ?? undefined,
    city: apiOrder.city ?? undefined,
    district: apiOrder.district ?? undefined,
    streetAddress: apiOrder.street_address ?? undefined,
    date: apiOrder.placed_at ? apiOrder.placed_at.slice(0, 10) : "",
    status: capitalize(apiOrder.status) as Order["status"],
    total: toNumber(apiOrder.total),
    discount: toNumber(apiOrder.discount_amount) > 0 ? toNumber(apiOrder.discount_amount) : undefined,
    notes: apiOrder.notes ?? undefined,
    items: orderedItems.reduce((sum, item) => sum + item.quantity, 0),
    paymentMethod: (apiOrder.payment_method ?? undefined) as PaymentMethod | undefined,
    paymentStatus: apiOrder.payment_status,
    // إثبات الدفع: المسار المخزن — العرض يتم عبر endpoint محمي (Blob) وليس <img> مباشر
    paymentScreenshot: payment?.proof_path ?? undefined,
    paymentId: payment?.id,
    orderedItems,
  };
}

export function adaptReview(apiReview: ApiReview): Review {
  return {
    id: String(apiReview.id),
    author: apiReview.author_name,
    product: apiReview.product_name ?? "Le Souvenir",
    productId: apiReview.product_id,
    rating: apiReview.rating,
    // غياب status = endpoint عام (معتمدة فقط) — الافتراضي approved
    status: capitalize(apiReview.status ?? "approved") as Review["status"],
    body: apiReview.body,
    date: (apiReview.created_at ?? "").slice(0, 10),
  };
}

export function adaptCoupon(apiCoupon: ApiCoupon): Discount {
  return {
    id: String(apiCoupon.id),
    code: apiCoupon.code,
    type: apiCoupon.type,
    value: toNumber(apiCoupon.value),
    expiresAt: apiCoupon.expires_at ?? undefined,
    usageLimit: apiCoupon.usage_limit ?? undefined,
    usedCount: apiCoupon.used_count ?? 0,
    minOrder: apiCoupon.min_order !== null ? toNumber(apiCoupon.min_order) : undefined,
    appliesTo: apiCoupon.applies_to,
    productIds: (apiCoupon.product_ids ?? []).map(Number),
    collectionIds: (apiCoupon.collection_ids ?? []).map(String),
    active: apiCoupon.is_active ?? true,
  };
}

export function adaptCustomer(apiUser: ApiUser): Customer {
  return {
    id: String(apiUser.id),
    name: apiUser.name,
    email: apiUser.email,
    phone: apiUser.phone ?? undefined,
    orders: apiUser.orders_count ?? 0,
    spent: apiUser.total_spent ?? 0,
  };
}

export function adaptUser(apiUser: ApiUser): UserAccount {
  const [firstName = "Customer", ...rest] = apiUser.name.trim().split(/\s+/);
  return {
    id: String(apiUser.id),
    email: apiUser.email,
    firstName,
    lastName: rest.join(" "),
    phone: apiUser.phone ?? undefined,
  };
}

/** خريطة slug العطر → المعرّف الرقمي في الـDB (لبناء payloads الأدمن). */
export function buildScentIdMap(apiProducts: ApiProduct[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const product of apiProducts) {
    for (const scent of product.scents ?? []) {
      if (scent.slug) map.set(scent.slug, scent.id);
    }
  }
  return map;
}
