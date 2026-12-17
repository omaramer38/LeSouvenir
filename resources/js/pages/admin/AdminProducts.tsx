import { useEffect, useMemo, useRef, useState } from "react";
import { BadgePercent, Edit2, Eye, Plus, Trash2, X } from "lucide-react";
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
  const { products, deleteProduct, updateProductStock, applyProductDiscount, removeProductDiscount } = useStore();
  const [query, setQuery] = useState("");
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((product) =>
      [product.name, product.category, product.subtitle, product.collections.join(" ")].some((field) =>
        field.toLowerCase().includes(q),
      ),
    );
  }, [products, query]);

  // Prune selection when products are deleted
  useEffect(() => {
    setSelected((current) => current.filter((id) => products.some((product) => product.id === id)));
  }, [products]);

  const filteredIds = useMemo(() => filtered.map((product) => product.id), [filtered]);
  const allSelected = filteredIds.length > 0 && filteredIds.every((id) => selected.includes(id));
  const someSelected = filteredIds.some((id) => selected.includes(id));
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
      setSelected((current) => current.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelected((current) => Array.from(new Set([...current, ...filteredIds])));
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

      <div className="mb-5">
        <AdminSearch value={query} onChange={setQuery} placeholder="Search products..." />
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
          {filtered.map((product) => (
            <tr key={product.id} className={`transition hover:bg-[#FFF8F5]/60 ${selected.includes(product.id) ? "bg-[#FFF0EC]/50" : ""}`}>
              <AdminTd>
                <input
                  type="checkbox"
                  checked={selected.includes(product.id)}
                  onChange={() => toggleOne(product.id)}
                  className="h-4 w-4 rounded accent-[#C9184A]"
                  aria-label={`Select ${product.name}`}
                />
              </AdminTd>
              <AdminTd>
                <img src={product.images?.[0] ?? product.image} alt={product.name} className="h-14 w-14 rounded-lg object-cover" />
              </AdminTd>
              <AdminTd>
                <p className="font-bold text-foreground">{product.name}</p>
                <p className="text-xs text-foreground/55">{product.subtitle}</p>
              </AdminTd>
              <AdminTd className="text-foreground/65">{product.collections.join(", ") || "—"}</AdminTd>
              <AdminTd>{product.category}</AdminTd>
              <AdminTd>
                <div className="flex flex-wrap items-center gap-1.5">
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
              <AdminTd>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground/75">
                  <Eye size={14} className="text-[#C9184A]" />
                  {product.viewsCount ?? 0}
                </span>
              </AdminTd>
              <AdminTd>
                <div className="flex flex-col gap-1.5">
                  {product.inStock ? (
                    <Badge tone="emerald">
                      {product.stockQuantity !== null && product.stockQuantity !== undefined
                        ? `In Stock (${product.stockQuantity})`
                        : "In Stock"}
                    </Badge>
                  ) : (
                    <Badge tone="neutral">Out of Stock</Badge>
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
                    className="h-8 w-20 rounded-md border border-border bg-white px-2 text-xs font-semibold text-foreground outline-none focus:border-[#C9184A]"
                  />
                </div>
              </AdminTd>
              <AdminTd>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openDiscountModal([product.id])}
                    className={`grid h-9 w-9 place-items-center rounded-lg border transition active:scale-90 ${
                      product.discountPercent !== undefined
                        ? "border-[#C9184A]/30 bg-[#FFF0EC] text-[#C9184A]"
                        : "border-border bg-white text-foreground/65 hover:border-[#C9184A]/40 hover:bg-[#FFF0EC] hover:text-[#C9184A]"
                    }`}
                    title={product.discountPercent !== undefined ? `Update discount (−${product.discountPercent}%)` : "Add discount"}
                    aria-label={`Set discount for ${product.name}`}
                  >
                    <BadgePercent size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(product)}
                    className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-[#C9184A]/40 hover:bg-[#FFF0EC] hover:text-[#C9184A] active:scale-90"
                    aria-label={`Edit ${product.name}`}
                  >
                    <Edit2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(product)}
                    className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-red-200 hover:bg-red-50 hover:text-[#A43A3A] active:scale-90"
                    aria-label={`Delete ${product.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </AdminTd>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <AdminTd colSpan={8} className="py-12 text-center text-foreground/50">
                No products match your search.
              </AdminTd>
            </tr>
          )}
        </tbody>
      </AdminTable>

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
