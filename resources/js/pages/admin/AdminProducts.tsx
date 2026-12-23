import { useEffect, useMemo, useRef, useState } from "react";
import { BadgePercent, ChevronLeft, ChevronRight, Edit2, Eye, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminSearch } from "../../components/admin/AdminSearch";
import { AdminTable, AdminTd, AdminTh, AdminTHead } from "../../components/admin/AdminTable";
import { ConfirmDialog } from "../../components/admin/ConfirmDialog";
import { ProductEditor } from "../../components/admin/ProductEditor";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useStore } from "../../context/StoreContext";
import type { Product } from "../../types";
import { formatCurrency } from "../../utils/format";

export function AdminProducts() {
  const { products, collections, categoryCards, deleteProduct, updateProductStock, applyProductDiscount, removeProductDiscount } = useStore();
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [collectionFilter, setCollectionFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<"all" | "in_stock" | "low_stock" | "out_of_stock" | "unlimited">("all");
  const [discountFilter, setDiscountFilter] = useState<"all" | "discounted" | "regular">("all");
  const [sortBy, setSortBy] = useState<"newest" | "name_asc" | "price_asc" | "price_desc" | "views_desc" | "stock_asc">("newest");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [presetCollection, setPresetCollection] = useState<string | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // Bulk selection + discount
  const [selected, setSelected] = useState<number[]>([]);
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [discountValue, setDiscountValue] = useState("");
  const [discountError, setDiscountError] = useState("");
  const selectAllRef = useRef<HTMLInputElement>(null);

  const categoryOptions = useMemo(() => {
    const names = new Set<string>([
      ...categoryCards.filter((card) => !card.archived).map((card) => card.name),
      ...products.map((product) => product.category).filter(Boolean),
    ]);
    return [...names];
  }, [categoryCards, products]);

  const collectionOptions = useMemo(() => {
    const names = new Set<string>([
      ...collections.map((c) => c.name),
      ...products.flatMap((p) => p.collections),
    ]);
    return [...names];
  }, [collections, products]);

  const hasActiveFilters =
    query.trim() !== "" ||
    categoryFilter !== "all" ||
    collectionFilter !== "all" ||
    stockFilter !== "all" ||
    discountFilter !== "all" ||
    sortBy !== "newest";

  const resetFilters = () => {
    setQuery("");
    setCategoryFilter("all");
    setCollectionFilter("all");
    setStockFilter("all");
    setDiscountFilter("all");
    setSortBy("newest");
    setPage(1);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((product) => {
      if (q) {
        const match = [product.name, product.category, product.subtitle, product.collections.join(" ")].some((field) =>
          field.toLowerCase().includes(q),
        );
        if (!match) return false;
      }
      if (categoryFilter !== "all" && product.category !== categoryFilter) {
        return false;
      }
      if (collectionFilter === "none" && product.collections.length > 0) {
        return false;
      }
      if (collectionFilter !== "all" && collectionFilter !== "none" && !product.collections.includes(collectionFilter)) {
        return false;
      }
      if (stockFilter !== "all") {
        const qty = product.stockQuantity;
        if (stockFilter === "out_of_stock" && !(!product.inStock || qty === 0)) return false;
        if (stockFilter === "in_stock" && (!product.inStock || qty === 0)) return false;
        if (stockFilter === "low_stock" && !(qty !== null && qty !== undefined && qty >= 1 && qty <= 5)) return false;
        if (stockFilter === "unlimited" && qty !== null && qty !== undefined) return false;
      }
      if (discountFilter === "discounted" && !(product.discountPercent && product.discountPercent > 0)) {
        return false;
      }
      if (discountFilter === "regular" && product.discountPercent && product.discountPercent > 0) {
        return false;
      }
      return true;
    });

    if (sortBy === "newest") return list;

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "name_asc":
          return a.name.localeCompare(b.name);
        case "price_asc":
          return a.price - b.price;
        case "price_desc":
          return b.price - a.price;
        case "views_desc":
          return (b.viewsCount ?? 0) - (a.viewsCount ?? 0);
        case "stock_asc": {
          const aq = a.stockQuantity ?? Number.POSITIVE_INFINITY;
          const bq = b.stockQuantity ?? Number.POSITIVE_INFINITY;
          return aq - bq;
        }
        default:
          return 0;
      }
    });
  }, [products, query, categoryFilter, collectionFilter, stockFilter, discountFilter, sortBy]);

  // Reset to page 1 when filters or page size change
  useEffect(() => {
    setPage(1);
  }, [query, categoryFilter, collectionFilter, stockFilter, discountFilter, sortBy, perPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const paginated = useMemo(
    () => filtered.slice(startIndex, startIndex + perPage),
    [filtered, startIndex, perPage],
  );

  // Prune selection when products are deleted
  useEffect(() => {
    setSelected((current) => current.filter((id) => products.some((product) => product.id === id)));
  }, [products]);

  const visibleIds = useMemo(() => paginated.map((product) => product.id), [paginated]);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id));
  const someSelected = visibleIds.some((id) => selected.includes(id));
  const selectedProducts = useMemo(
    () => products.filter((product) => selected.includes(product.id)),
    [products, selected],
  );
  const anyDiscounted = selectedProducts.some((product) => product.discountPercent !== undefined);

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected && !allSelected;
  }, [someSelected, allSelected]);

  const toggleAll = () => {
    if (allSelected) {
      setSelected((current) => current.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelected((current) => Array.from(new Set([...current, ...visibleIds])));
    }
  };

  const toggleOne = (id: number) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const openCreate = (collection?: string) => {
    setEditingProduct(null);
    setPresetCollection(collection);
    setEditorOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setPresetCollection(undefined);
    setEditorOpen(true);
  };

  const openDiscountModal = (ids: number[]) => {
    setSelected(ids);
    setDiscountValue("");
    setDiscountError("");
    setDiscountModalOpen(true);
  };

  // Live preview of the discounted price for the first selected product
  const previewProduct = selectedProducts[0];
  const previewParsed = Number(discountValue);
  const previewValid =
    discountValue.trim() !== "" && !Number.isNaN(previewParsed) && previewParsed >= 0 && previewParsed <= 100;
  const previewBase = previewProduct ? (previewProduct.originalPrice ?? previewProduct.price) : 0;
  const previewPrice =
    previewValid && previewProduct ? Math.round(previewBase * ((100 - previewParsed) / 100) * 100) / 100 : null;

  const applyDiscount = () => {
    if (discountValue.trim() === "" || Number.isNaN(previewParsed)) {
      setDiscountError("Enter a valid numeric percentage (0–100).");
      return;
    }
    if (previewParsed < 0) {
      setDiscountError("Minimum discount is 0%.");
      return;
    }
    if (previewParsed > 100) {
      setDiscountError("Maximum discount is 100%.");
      return;
    }
    if (previewParsed === 0) {
      // 0% means no discount — clear it for the selected products
      removeProductDiscount(selected);
    } else {
      applyProductDiscount(selected, previewParsed);
    }
    setDiscountModalOpen(false);
    setSelected([]);
  };

  const clearSelection = () => setSelected([]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <AdminHeader title="Products" copy="Add products, manage categories and availability, and keep your catalog looking beautiful." />
        <Button onClick={() => openCreate()} className="flex items-center gap-2">
          <Plus size={18} /> Add Product
        </Button>
      </div>

      <div className="mb-4 grid gap-3 rounded-xl border border-border bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[220px] flex-1">
            <AdminSearch value={query} onChange={setQuery} placeholder="Search products..." />
          </div>
          <span className="text-xs font-bold text-foreground/60">
            {filtered.length === 0
              ? "0 products"
              : `Showing ${startIndex + 1}–${Math.min(startIndex + perPage, filtered.length)} of ${filtered.length}`}
          </span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-10 rounded-lg border border-border bg-[#FFF8F5]/60 px-3 text-xs font-semibold text-foreground outline-none transition focus:border-[#C9184A]"
          >
            <option value="all">All Categories</option>
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>

          <select
            value={collectionFilter}
            onChange={(e) => setCollectionFilter(e.target.value)}
            aria-label="Filter by collection"
            className="h-10 rounded-lg border border-border bg-[#FFF8F5]/60 px-3 text-xs font-semibold text-foreground outline-none transition focus:border-[#C9184A]"
          >
            <option value="all">All Collections</option>
            <option value="none">No Collection</option>
            {collectionOptions.map((col) => (
              <option key={col} value={col}>{col}</option>
            ))}
          </select>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as typeof stockFilter)}
            aria-label="Filter by stock status"
            className="h-10 rounded-lg border border-border bg-[#FFF8F5]/60 px-3 text-xs font-semibold text-foreground outline-none transition focus:border-[#C9184A]"
          >
            <option value="all">All Stock</option>
            <option value="in_stock">In Stock</option>
            <option value="low_stock">Low Stock (1–5)</option>
            <option value="out_of_stock">Out of Stock</option>
            <option value="unlimited">Unlimited (∞)</option>
          </select>

          <select
            value={discountFilter}
            onChange={(e) => setDiscountFilter(e.target.value as typeof discountFilter)}
            aria-label="Filter by discount"
            className="h-10 rounded-lg border border-border bg-[#FFF8F5]/60 px-3 text-xs font-semibold text-foreground outline-none transition focus:border-[#C9184A]"
          >
            <option value="all">All Prices</option>
            <option value="discounted">Discounted Only</option>
            <option value="regular">No Discount</option>
          </select>

          <div className="flex gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort products"
              className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-[#FFF8F5]/60 px-3 text-xs font-semibold text-foreground outline-none transition focus:border-[#C9184A]"
            >
              <option value="newest">Newest</option>
              <option value="name_asc">Name (A–Z)</option>
              <option value="price_asc">Price: Low → High</option>
              <option value="price_desc">Price: High → Low</option>
              <option value="views_desc">Most Viewed</option>
              <option value="stock_asc">Stock: Low → High</option>
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Reset filters"
                aria-label="Reset filters"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-[#C9184A]/40 hover:bg-[#FFF0EC] hover:text-[#C9184A]"
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bulk selection toolbar */}
      {selected.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-[#C9184A]/20 bg-[#FFF0EC] px-4 py-3">
          <span className="text-sm font-bold text-[#C9184A]">{selected.length} product{selected.length > 1 ? "s" : ""} selected</span>
          <Button size="sm" onClick={() => openDiscountModal(selected)} className="flex items-center gap-1.5">
            <BadgePercent size={14} /> Add Discount
          </Button>
          {anyDiscounted && (
            <Button size="sm" variant="outline" onClick={() => removeProductDiscount(selected)}>
              Remove Discount
            </Button>
          )}
          <button
            type="button"
            onClick={clearSelection}
            className="inline-flex items-center gap-1 text-xs font-bold text-foreground/55 transition hover:text-[#A43A3A]"
          >
            <X size={13} /> Clear selection
          </button>
        </div>
      )}

      <AdminTable minWidth={960}>
        <AdminTHead>
          <AdminTh>
            <input
              ref={selectAllRef}
              type="checkbox"
              checked={allSelected}
              onChange={toggleAll}
              className="h-4 w-4 rounded accent-[#C9184A]"
              aria-label="Select all products"
            />
          </AdminTh>
          <AdminTh>Image</AdminTh>
          <AdminTh>Product Name</AdminTh>
          <AdminTh>Collection</AdminTh>
          <AdminTh>Category</AdminTh>
          <AdminTh>Price</AdminTh>
          <AdminTh>Views</AdminTh>
          <AdminTh>Status</AdminTh>
          <AdminTh className="text-right">Actions</AdminTh>
        </AdminTHead>
        <tbody className="divide-y divide-border">
          {paginated.map((product) => (
            <tr key={product.id} className={`transition hover:bg-[#FFF8F5]/60 ${selected.includes(product.id) ? "bg-[#FFF0EC]/50" : ""}`}>
              <AdminTd className="py-2.5">
                <input
                  type="checkbox"
                  checked={selected.includes(product.id)}
                  onChange={() => toggleOne(product.id)}
                  className="h-4 w-4 rounded accent-[#C9184A]"
                  aria-label={`Select ${product.name}`}
                />
              </AdminTd>
              <AdminTd className="py-2.5">
                <img
                  src={product.images?.[0] ?? product.image}
                  alt={product.name}
                  loading="lazy"
                  decoding="async"
                  className="h-11 w-11 rounded-lg object-cover"
                />
              </AdminTd>
              <AdminTd className="py-2.5">
                <p className="font-bold text-foreground leading-tight">{product.name}</p>
                <p className="text-xs text-foreground/55">{product.subtitle}</p>
              </AdminTd>
              <AdminTd className="py-2.5 text-xs text-foreground/65">{product.collections.join(", ") || "—"}</AdminTd>
              <AdminTd className="py-2.5 text-xs font-medium">{product.category}</AdminTd>
              <AdminTd className="py-2.5 whitespace-nowrap">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold">{formatCurrency(product.price)}</span>
                  {product.discountPercent !== undefined && (
                    <>
                      {product.originalPrice && product.originalPrice > product.price && (
                        <span className="text-xs font-normal text-foreground/40 line-through">
                          {formatCurrency(product.originalPrice)}
                        </span>
                      )}
                      <span className="rounded bg-[#FFF0EC] px-1.5 py-0.5 text-[10px] font-bold text-[#C9184A]">
                        −{product.discountPercent}%
                      </span>
                    </>
                  )}
                </div>
              </AdminTd>
              <AdminTd className="py-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground/75">
                  <Eye size={14} className="text-[#C9184A]" />
                  {product.viewsCount ?? 0}
                </span>
              </AdminTd>
              <AdminTd className="py-2.5">
                <div className="flex items-center gap-2">
                  {product.inStock ? (
                    <Badge tone={product.stockQuantity !== null && product.stockQuantity !== undefined && product.stockQuantity <= 5 ? "gold" : "emerald"}>
                      {product.stockQuantity !== null && product.stockQuantity !== undefined
                        ? `Stock: ${product.stockQuantity}`
                        : "In Stock"}
                    </Badge>
                  ) : (
                    <Badge tone="neutral">Out</Badge>
                  )}
                  <input
                    type="number"
                    min={0}
                    placeholder="∞"
                    aria-label={`Stock quantity for ${product.name}`}
                    defaultValue={product.stockQuantity ?? ""}
                    key={`${product.id}-${product.stockQuantity ?? "unlimited"}`}
                    onBlur={(e) => {
                      const raw = e.target.value.trim();
                      const next = raw === "" ? null : Math.max(0, Math.floor(Number(raw)));
                      if (next !== (product.stockQuantity ?? null)) {
                        void updateProductStock(product.id, next);
                      }
                    }}
                    className="h-8 w-16 rounded-md border border-border bg-white px-2 text-center text-xs font-semibold text-foreground outline-none focus:border-[#C9184A]"
                  />
                </div>
              </AdminTd>
              <AdminTd className="py-2.5">
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => openDiscountModal([product.id])}
                    className={`grid h-8 w-8 place-items-center rounded-lg border transition active:scale-90 ${
                      product.discountPercent !== undefined
                        ? "border-[#C9184A]/30 bg-[#FFF0EC] text-[#C9184A]"
                        : "border-border bg-white text-foreground/65 hover:border-[#C9184A]/40 hover:bg-[#FFF0EC] hover:text-[#C9184A]"
                    }`}
                    title={product.discountPercent !== undefined ? `Update discount (−${product.discountPercent}%)` : "Add discount"}
                    aria-label={`Set discount for ${product.name}`}
                  >
                    <BadgePercent size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(product)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-[#C9184A]/40 hover:bg-[#FFF0EC] hover:text-[#C9184A] active:scale-90"
                    aria-label={`Edit ${product.name}`}
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(product)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-red-200 hover:bg-red-50 hover:text-[#A43A3A] active:scale-90"
                    aria-label={`Delete ${product.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </AdminTd>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <AdminTd colSpan={9} className="py-12 text-center text-foreground/50">
                No products match your filters.
              </AdminTd>
            </tr>
          )}
        </tbody>
      </AdminTable>

      {/* Pagination Bar */}
      {filtered.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-foreground/65">
            <span>Rows per page:</span>
            <select
              value={perPage}
              onChange={(e) => setPerPage(Number(e.target.value))}
              aria-label="Rows per page"
              className="h-8 rounded-md border border-border bg-[#FFF8F5]/60 px-2 font-bold text-foreground outline-none focus:border-[#C9184A]"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
            <span className="ml-2 font-semibold">
              Page {safePage} of {totalPages}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 font-semibold text-foreground/75 transition hover:border-[#C9184A]/40 hover:text-[#C9184A] disabled:opacity-40"
            >
              <ChevronLeft size={14} /> Prev
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
              .map((p, idx, arr) => (
                <span key={p} className="inline-flex items-center gap-1.5">
                  {idx > 0 && arr[idx - 1] !== p - 1 && <span className="px-1 text-foreground/40">…</span>}
                  <button
                    type="button"
                    onClick={() => setPage(p)}
                    className={`grid h-8 min-w-8 place-items-center rounded-lg px-2 font-bold transition ${
                      p === safePage
                        ? "bg-[#C9184A] text-white shadow-xs"
                        : "border border-border bg-white text-foreground/70 hover:border-[#C9184A]/40 hover:text-[#C9184A]"
                    }`}
                  >
                    {p}
                  </button>
                </span>
              ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 font-semibold text-foreground/75 transition hover:border-[#C9184A]/40 hover:text-[#C9184A] disabled:opacity-40"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Discount modal */}
      <AdminModal
        open={discountModalOpen}
        onClose={() => setDiscountModalOpen(false)}
        title="Add Discount"
        subtitle={`Apply a percentage discount to ${selected.length} selected product${selected.length === 1 ? "" : "s"}`}
      >
        <div className="grid gap-5">
          <label className="grid gap-1.5 text-sm font-semibold text-foreground">
            Discount percentage
            <div className="relative">
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={discountValue}
                onChange={(event) => {
                  setDiscountValue(event.target.value);
                  setDiscountError("");
                }}
                placeholder="e.g. 20"
                className="min-h-12 w-full rounded-md border border-border bg-white px-3 pr-10 text-sm font-bold outline-none transition focus:border-[#C9184A] focus:ring-2 focus:ring-[#C9184A]/15"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-foreground/40">%</span>
            </div>
          </label>

          {discountError && (
            <p className="rounded-lg border border-[#A43A3A]/20 bg-[#FBEAEA] px-4 py-2.5 text-sm font-semibold text-[#A43A3A]">
              {discountError}
            </p>
          )}

          {previewValid && previewProduct && previewPrice !== null && (
            <div className="rounded-lg border border-border bg-[#FFF8F5] px-4 py-3 text-sm">
              <span className="text-foreground/65">Preview — </span>
              <span className="font-bold text-foreground">{previewProduct.name}:</span>{" "}
              <span className="font-bold text-[#C9184A]">{formatCurrency(previewPrice)}</span>
              <span className="ml-1.5 text-foreground/45 line-through">{formatCurrency(previewBase)}</span>
              <span className="ml-1.5 rounded bg-[#FFF0EC] px-1.5 py-0.5 text-[10px] font-bold text-[#C9184A]">
                −{previewParsed}%
              </span>
            </div>
          )}

          <p className="text-xs leading-5 text-foreground/55">
            The original price is preserved so you can change or remove the discount later. Enter 0% to clear the
            discount from the selected products.
          </p>

          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setDiscountModalOpen(false)}>
              Cancel
            </Button>
            {anyDiscounted && (
              <Button
                type="button"
                variant="ghost"
                className="text-[#A43A3A] hover:bg-[#FBEAEA]"
                onClick={() => {
                  removeProductDiscount(selected);
                  setDiscountModalOpen(false);
                  setSelected([]);
                }}
              >
                Remove Discount
              </Button>
            )}
            <Button type="button" onClick={applyDiscount}>
              Apply Discount
            </Button>
          </div>
        </div>
      </AdminModal>

      <ProductEditor
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        product={editingProduct}
        presetCollection={presetCollection}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete Product"
        onConfirm={() => deleteTarget && deleteProduct(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
