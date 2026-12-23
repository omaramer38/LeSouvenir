import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, Check, MessageSquareText, Sparkles } from "lucide-react";
import { AdminModal } from "./AdminModal";
import { MultiImageUpload } from "./MultiImageUpload";
import { useStore } from "../../context/StoreContext";
import type { Product, ProductCategory, ScentVariant } from "../../types";
import { Button } from "../ui/Button";
import { Field, TextArea } from "../ui/Field";

export function ProductEditor({
  open,
  onClose,
  product,
  presetCollection,
}: {
  open: boolean;
  onClose: () => void;
  product?: Product | null;
  presetCollection?: string;
}) {
  const { addProduct, updateProduct, scents, collections, categoryCards, products } = useStore();
  const activeScents = scents.filter((scent) => scent.active);

  // Category options come from the admin-managed categories (plus any category
  // already in use by existing products so those always stay selectable).
  const categoryOptions = useMemo(() => {
    const names = new Set<string>([
      ...categoryCards.filter((card) => !card.archived).map((card) => card.name),
      ...products.map((product) => product.category),
    ]);
    return [...names];
  }, [categoryCards, products]);
  // Scents linked to an existing product that were deactivated later must stay linked.
  const inactiveLinked = (product?.availableScents ?? []).filter(
    (variant) => !activeScents.some((scent) => scent.id === variant.id),
  );

  const [form, setForm] = useState({
    name: "",
    description: "",
    price: 12,
    category: "Wax Melts" as ProductCategory,
    collection: "",
    inStock: true,
    stockQuantity: "" as string,
    isBox: false,
    boxItemsCount: "4",
    allowCustomerNotes: true,
    customerNotesPlaceholder: "",
    images: [] as string[],
  });
  const [scentMode, setScentMode] = useState<"none" | "all" | "specific">("none");
  const [selectedScentIds, setSelectedScentIds] = useState<string[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    if (product) {
      setForm({
        name: product.name,
        description: product.description,
        price: product.price,
        category: product.category,
        collection: product.collections[0] ?? "",
        inStock: product.inStock,
        stockQuantity: product.stockQuantity !== null && product.stockQuantity !== undefined ? String(product.stockQuantity) : "",
        isBox: Boolean(product.isBox),
        boxItemsCount: product.boxItemsCount ? String(product.boxItemsCount) : "4",
        allowCustomerNotes: product.allowCustomerNotes !== false,
        customerNotesPlaceholder: product.customerNotesPlaceholder ?? "",
        images: product.images?.length ? product.images : [product.image],
      });
      const linkedIds = product.availableScents?.map((variant) => variant.id).filter(Boolean) ?? [];
      if (linkedIds.length === 0) {
        setScentMode("none");
        setSelectedScentIds([]);
      } else {
        const activeLinked = linkedIds.filter((id) => activeScents.some((s) => s.id === id));
        const allLinked =
          activeScents.length > 0 &&
          activeLinked.length === activeScents.length &&
          activeScents.every((s) => linkedIds.includes(s.id));
        setScentMode(allLinked ? "all" : "specific");
        setSelectedScentIds(allLinked ? activeScents.map((s) => s.id) : linkedIds);
      }
    } else {
      setForm({
        name: "",
        description: "",
        price: 12,
        category: "Wax Melts",
        collection: presetCollection ?? collections[0]?.name ?? "",
        inStock: true,
        stockQuantity: "",
        isBox: false,
        boxItemsCount: "4",
        allowCustomerNotes: true,
        customerNotesPlaceholder: "",
        images: [],
      });
      setScentMode("all");
      setSelectedScentIds([]);
    }
    setError("");
  }, [open, product]);

  const toggleScent = (id: string) => {
    setSelectedScentIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Please add a product name.");
      return;
    }
    if (!form.description.trim()) {
      setError("Please add a short description.");
      return;
    }
    if (form.images.length === 0) {
      setError("Please upload at least one product image from your device.");
      return;
    }
    if (form.price <= 0) {
      setError("Price must be greater than zero.");
      return;
    }

    const parsedBoxCount = Math.floor(Number(form.boxItemsCount));
    if (form.isBox && (!Number.isFinite(parsedBoxCount) || parsedBoxCount < 2 || parsedBoxCount > 50)) {
      setError("Box items count must be between 2 and 50.");
      return;
    }

    const chosenScents: ScentVariant[] =
      scentMode === "none"
        ? []
        : [
            // Keep deactivated-but-linked scents on existing products.
            ...inactiveLinked,
            ...activeScents
              .filter((scent) => scentMode === "all" || selectedScentIds.includes(scent.id))
              .map((scent) => ({ id: scent.id, name: scent.name, description: scent.description })),
          ];
    const availableScents: ScentVariant[] | undefined = chosenScents.length > 0 ? chosenScents : undefined;

    const payload = {
      name: form.name.trim(),
      subtitle: form.category,
      category: form.category,
      price: form.price,
      rating: product?.rating ?? 0,
      reviews: product?.reviews ?? 0,
      image: form.images[0],
      images: form.images,
      description: form.description.trim(),
      notes: product?.notes ?? { top: ["Custom"], heart: ["Studio blend"], base: ["Soft musk"] },
      availableScents,
      ingredients: product?.ingredients ?? "Configured in admin",
      howToUse: product?.howToUse ?? "Add product instructions before publishing.",
      safety: product?.safety ?? "Add safety guidance before publishing.",
      inStock: form.inStock,
      stockQuantity: !form.inStock
        ? 0
        : form.stockQuantity.trim() === ""
          ? null
          : Math.max(0, Math.floor(Number(form.stockQuantity))),
      collections: form.collection ? [form.collection] : [],
      featured: product?.featured ?? false,
      isBox: form.isBox,
      boxItemsCount: form.isBox ? parsedBoxCount : null,
      allowCustomerNotes: form.allowCustomerNotes,
      customerNotesPlaceholder: form.customerNotesPlaceholder.trim() || undefined,
      originalPrice: product?.originalPrice,
      discountPercent: product?.discountPercent,
      burnTime: product?.burnTime,
    };

    if (product) {
      updateProduct({ ...product, ...payload });
    } else {
      addProduct(payload);
    }
    onClose();
  };

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      title={product ? "Edit Product" : "Add Product"}
      subtitle="General details, category, status and image"
      wide
    >
      <form onSubmit={submit} className="grid gap-5">
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#C9184A]">General</p>
          <div className="grid gap-4">
            <Field
              label="Product Name *"
              placeholder="e.g. Rose & Oud"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
            <TextArea
              label="Description *"
              placeholder="A short, elegant description shown on the product page..."
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
            <Field
              label="Price *"
              type="number"
              min={0}
              step={0.01}
              value={form.price}
              onChange={(event) => setForm({ ...form, price: Number(event.target.value) })}
            />
          </div>
        </div>

        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#C9184A]">Category & Collection</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-semibold text-foreground">
              <span>Category</span>
              <select
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value as ProductCategory })}
                className="min-h-11 rounded-md border border-border bg-white px-3 text-sm font-normal outline-none transition focus:border-[#C9184A] focus:ring-2 focus:ring-[#C9184A]/15"
              >
                {categoryOptions.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-foreground">
              <span>Collection</span>
              <select
                value={form.collection}
                onChange={(event) => setForm({ ...form, collection: event.target.value })}
                className="min-h-11 rounded-md border border-border bg-white px-3 text-sm font-normal outline-none transition focus:border-[#C9184A] focus:ring-2 focus:ring-[#C9184A]/15"
              >
                <option value="">No collection</option>
                {collections.map((collection) => (
                  <option key={collection.id} value={collection.name}>
                    {collection.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#C9184A]">Status &amp; Stock</p>
          <div className="flex flex-wrap items-center gap-3">
            {(["In Stock", "Out of Stock"] as const).map((label) => {
              const value = label === "In Stock";
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      inStock: value,
                      stockQuantity: !value ? "0" : form.stockQuantity === "0" ? "" : form.stockQuantity,
                    })
                  }
                  className={`rounded-full px-5 py-2.5 text-sm font-bold transition active:scale-95 ${
                    form.inStock === value
                      ? value
                        ? "bg-[#2E7D57] text-white shadow-sm"
                        : "bg-[#A43A3A] text-white shadow-sm"
                      : "border border-border bg-white text-foreground/60 hover:border-[#C9184A]/35"
                  }`}
                >
                  {value ? <Check size={14} className="mr-1.5 inline" /> : null}
                  {label}
                </button>
              );
            })}
            <div className="min-w-[190px] flex-1">
              <Field
                label="Stock Quantity (blank = unlimited)"
                type="number"
                min={0}
                placeholder="Unlimited"
                value={form.stockQuantity}
                onChange={(event) => {
                  const val = event.target.value;
                  const num = val.trim() === "" ? null : Math.max(0, Math.floor(Number(val)));
                  setForm({
                    ...form,
                    stockQuantity: val,
                    inStock: num === null ? true : num > 0,
                  });
                }}
              />
            </div>
          </div>
        </div>

        {/* Box Configuration */}
        <div className="rounded-lg border border-border bg-[#FFF8F5] p-4">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-foreground">Customizable Box Product</p>
              <p className="text-xs text-foreground/60">
                Let customers pick a set number of candles/pieces &amp; scents inside this box.
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.isBox}
              onChange={(e) => setForm({ ...form, isBox: e.target.checked })}
              className="h-5 w-5 rounded border-border accent-[#C9184A]"
            />
          </label>
          {form.isBox && (
            <div className="mt-3 border-t border-border/60 pt-3 sm:max-w-xs">
              <Field
                label="Pieces / Scents to Choose *"
                type="number"
                min={2}
                max={50}
                value={form.boxItemsCount}
                onChange={(e) => setForm({ ...form, boxItemsCount: e.target.value })}
                placeholder="e.g. 4"
                required
              />
            </div>
          )}
        </div>

        {/* Customer Notes / Customization Configuration */}
        <div className="rounded-lg border border-border bg-[#FFF8F5] p-4">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                <MessageSquareText size={15} className="text-[#C9184A]" /> Customer Notes &amp; Custom Requests
              </p>
              <p className="text-xs text-foreground/60">
                Allow customers to write notes (desired shape, color, scent, or gift message) before adding to cart.
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.allowCustomerNotes}
              onChange={(e) => setForm({ ...form, allowCustomerNotes: e.target.checked })}
              className="h-5 w-5 rounded border-border accent-[#C9184A]"
            />
          </label>
          {form.allowCustomerNotes && (
            <div className="mt-3 border-t border-border/60 pt-3">
              <Field
                label="Placeholder Hint (Optional)"
                value={form.customerNotesPlaceholder}
                onChange={(e) => setForm({ ...form, customerNotesPlaceholder: e.target.value })}
                placeholder="e.g. Tell us your preferred color, shape, scent, or gift message..."
                maxLength={255}
              />
            </div>
          )}
        </div>

        {/* Scents logic — available for ALL products & categories */}
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#C9184A]">
            <Sparkles size={12} className="mr-1 inline" /> Scents (All Categories)
          </p>
          <div className="rounded-lg border border-border bg-[#FFF8F5] p-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setScentMode("none")}
                className={`rounded-full px-4 py-2 text-sm font-bold transition active:scale-95 ${
                  scentMode === "none"
                    ? "bg-[#1A0A0E] text-white shadow-sm"
                    : "border border-border bg-white text-foreground/60"
                }`}
              >
                No Scents
              </button>
              <button
                type="button"
                onClick={() => setScentMode("all")}
                className={`rounded-full px-4 py-2 text-sm font-bold transition active:scale-95 ${
                  scentMode === "all"
                    ? "bg-[#C9184A] text-white shadow-sm"
                    : "border border-border bg-white text-foreground/60"
                }`}
              >
                All Scents
              </button>
              <button
                type="button"
                onClick={() => setScentMode("specific")}
                className={`rounded-full px-4 py-2 text-sm font-bold transition active:scale-95 ${
                  scentMode === "specific"
                    ? "bg-[#C9184A] text-white shadow-sm"
                    : "border border-border bg-white text-foreground/60"
                }`}
              >
                Select Specific Scents
              </button>
            </div>

            {scentMode === "specific" && (
              <div className="mt-4 grid max-h-44 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                {activeScents.map((scent) => {
                  const isSelected = selectedScentIds.includes(scent.id);
                  return (
                    <button
                      key={scent.id}
                      type="button"
                      onClick={() => toggleScent(scent.id)}
                      className={`flex items-center justify-between rounded-md border px-3 py-2 text-left text-xs font-semibold transition active:scale-95 ${
                        isSelected
                          ? "border-[#C9184A]/40 bg-[#FFF0EC] text-[#C9184A]"
                          : "border-border bg-white text-foreground/65 hover:border-[#C9184A]/30"
                      }`}
                    >
                      <span>{scent.name}</span>
                      {isSelected && <Check size={13} />}
                    </button>
                  );
                })}
                {inactiveLinked.map((variant) => (
                  <span
                    key={variant.id}
                    title="This scent is inactive but stays linked to this product"
                    className="flex items-center justify-between rounded-md border border-dashed border-foreground/20 bg-[#F5EDE8] px-3 py-2 text-left text-xs font-semibold text-foreground/45"
                  >
                    <span>{variant.name} (inactive)</span>
                    <Check size={13} />
                  </span>
                ))}
                {activeScents.length === 0 && inactiveLinked.length === 0 && (
                  <p className="col-span-full text-xs text-foreground/55">
                    No active scents yet — create some on the Scents page first.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#C9184A]">Product Images</p>
          <MultiImageUpload images={form.images} onChange={(images) => setForm({ ...form, images })} />
        </div>

        {error && (
          <p className="flex items-center gap-2 rounded-lg border border-[#C9184A]/25 bg-[#FFF0EC] px-4 py-3 text-sm font-semibold text-[#C9184A]">
            <AlertCircle size={16} /> {error}
          </p>
        )}

        <div className="flex justify-end gap-3 border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{product ? "Save Changes" : "Add Product"}</Button>
        </div>
      </form>
    </AdminModal>
  );
}
