import { useMemo, useState, type FormEvent } from "react";
import { Check, Edit2, Plus, Trash2 } from "lucide-react";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminSearch } from "../../components/admin/AdminSearch";
import { AdminTable, AdminTd, AdminTh, AdminTHead } from "../../components/admin/AdminTable";
import { ConfirmDialog } from "../../components/admin/ConfirmDialog";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { useStore } from "../../context/StoreContext";
import type { Discount } from "../../types";
import { formatCurrency, formatDate } from "../../utils/format";

interface DiscountForm {
  code: string;
  type: "percentage" | "fixed";
  value: number;
  expiresAt: string;
  usageLimit: string;
  minOrder: string;
  appliesTo: "all" | "products" | "collections";
  productIds: number[];
  collectionIds: string[];
  active: boolean;
}

const emptyForm: DiscountForm = {
  code: "",
  type: "percentage",
  value: 10,
  expiresAt: "",
  usageLimit: "",
  minOrder: "",
  appliesTo: "all",
  productIds: [],
  collectionIds: [],
  active: true,
};

export function AdminDiscounts() {
  const { discounts, products, collections, addDiscount, updateDiscount, deleteDiscount } = useStore();
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Discount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Discount | null>(null);
  const [form, setForm] = useState<DiscountForm>(emptyForm);
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return discounts;
    return discounts.filter((discount) => discount.code.toLowerCase().includes(q));
  }, [discounts, query]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setModalOpen(true);
  };

  const openEdit = (discount: Discount) => {
    setEditing(discount);
    setForm({
      code: discount.code,
      type: discount.type,
      value: discount.value,
      expiresAt: discount.expiresAt ?? "",
      usageLimit: discount.usageLimit !== undefined ? String(discount.usageLimit) : "",
      minOrder: discount.minOrder !== undefined ? String(discount.minOrder) : "",
      appliesTo: discount.appliesTo,
      productIds: discount.productIds,
      collectionIds: discount.collectionIds,
      active: discount.active,
    });
    setError("");
    setModalOpen(true);
  };

  const toggleInList = <T,>(list: T[], item: T) =>
    list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const code = form.code.trim().toUpperCase().replace(/\s+/g, "");
    if (!code) {
      setError("Please add a discount code.");
      return;
    }
    if (!Number.isFinite(form.value) || form.value <= 0 || (form.type === "percentage" && form.value > 100)) {
      setError(form.type === "percentage" ? "Percentage must be between 1 and 100." : "Value must be greater than zero.");
      return;
    }
    if (form.appliesTo === "products" && form.productIds.length === 0) {
      setError("Select at least one product.");
      return;
    }
    if (form.appliesTo === "collections" && form.collectionIds.length === 0) {
      setError("Select at least one collection.");
      return;
    }

    const payload = {
      code,
      type: form.type,
      value: form.value,
      expiresAt: form.expiresAt || undefined,
      usageLimit: form.usageLimit ? Number(form.usageLimit) : undefined,
      minOrder: form.minOrder ? Number(form.minOrder) : undefined,
      appliesTo: form.appliesTo,
      productIds: form.productIds,
      collectionIds: form.collectionIds,
      active: form.active,
    };

    if (editing) {
      updateDiscount({ ...editing, ...payload });
    } else {
      addDiscount(payload);
    }
    setModalOpen(false);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <AdminHeader
          title="Discounts"
          copy="Create promo codes, set limits, and choose what they apply to."
        />
        <Button onClick={openCreate} className="flex items-center gap-2">
          <Plus size={18} /> Add Discount
        </Button>
      </div>

      <div className="mb-5">
        <AdminSearch value={query} onChange={setQuery} placeholder="Search discount codes..." />
      </div>

      <AdminTable minWidth={820}>
        <AdminTHead>
          <AdminTh>Code</AdminTh>
          <AdminTh>Value</AdminTh>
          <AdminTh>Expires</AdminTh>
          <AdminTh>Usage</AdminTh>
          <AdminTh>Applies To</AdminTh>
          <AdminTh>Status</AdminTh>
          <AdminTh className="text-right">Actions</AdminTh>
        </AdminTHead>
        <tbody className="divide-y divide-border">
          {filtered.map((discount) => (
            <tr key={discount.id} className="transition hover:bg-[#FFF8F5]/60">
              <AdminTd>
                <span className="rounded-md bg-[#FFF0EC] px-2.5 py-1 font-mono text-xs font-bold text-[#C9184A]">
                  {discount.code}
                </span>
              </AdminTd>
              <AdminTd className="font-bold">
                {discount.type === "percentage" ? `${discount.value}%` : formatCurrency(discount.value)}
              </AdminTd>
              <AdminTd className="text-foreground/70">
                {discount.expiresAt ? formatDate(discount.expiresAt) : "No expiry"}
              </AdminTd>
              <AdminTd className="text-foreground/70">
                {discount.usedCount}
                {discount.usageLimit ? ` / ${discount.usageLimit}` : ""}
              </AdminTd>
              <AdminTd className="text-foreground/70">
                {discount.appliesTo === "all"
                  ? "All products"
                  : discount.appliesTo === "products"
                    ? `${discount.productIds.length} products`
                    : `${discount.collectionIds.length} collections`}
                {discount.minOrder ? ` · min ${formatCurrency(discount.minOrder)}` : ""}
              </AdminTd>
              <AdminTd>
                <button
                  type="button"
                  onClick={() => updateDiscount({ ...discount, active: !discount.active })}
                  className="transition active:scale-95"
                >
                  {discount.active ? <Badge tone="emerald">Active</Badge> : <Badge tone="neutral">Paused</Badge>}
                </button>
              </AdminTd>
              <AdminTd>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(discount)}
                    className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-[#C9184A]/40 hover:bg-[#FFF0EC] hover:text-[#C9184A] active:scale-90"
                    aria-label={`Edit ${discount.code}`}
                  >
                    <Edit2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(discount)}
                    className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-red-200 hover:bg-red-50 hover:text-[#A43A3A] active:scale-90"
                    aria-label={`Delete ${discount.code}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </AdminTd>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <AdminTd colSpan={7} className="py-12 text-center text-foreground/50">No discount codes match your search.</AdminTd>
            </tr>
          )}
        </tbody>
      </AdminTable>

      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Discount" : "Add Discount"}
        subtitle="Set the code, value, limits, and what it applies to"
        wide
      >
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Discount Code *"
              placeholder="e.g. WELCOME10"
              value={form.code}
              onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
            />
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <label className="grid gap-1.5 text-sm font-semibold text-foreground">
                <span>Value *</span>
                <input
                  type="number"
                  min={0}
                  step={form.type === "percentage" ? 1 : 0.01}
                  value={form.value}
                  onChange={(event) => setForm({ ...form, value: Number(event.target.value) })}
                  className="min-h-11 rounded-md border border-border bg-white px-3 text-sm font-normal outline-none transition focus:border-[#C9184A] focus:ring-2 focus:ring-[#C9184A]/15"
                />
              </label>
              <label className="grid gap-1.5 text-sm font-semibold text-foreground">
                <span>Type</span>
                <select
                  value={form.type}
                  onChange={(event) => setForm({ ...form, type: event.target.value as "percentage" | "fixed" })}
                  className="min-h-11 rounded-md border border-border bg-white px-3 text-sm font-normal outline-none transition focus:border-[#C9184A]"
                >
                  <option value="percentage">% Off</option>
                  <option value="fixed">Fixed Amount</option>
                </select>
              </label>
            </div>
            <Field
              label="Expiration Date"
              type="date"
              value={form.expiresAt}
              onChange={(event) => setForm({ ...form, expiresAt: event.target.value })}
            />
            <Field
              label="Usage Limit"
              type="number"
              min={0}
              placeholder="Unlimited if empty"
              value={form.usageLimit}
              onChange={(event) => setForm({ ...form, usageLimit: event.target.value })}
            />
            <Field
              label="Minimum Order (optional)"
              type="number"
              min={0}
              step={0.01}
              placeholder="e.g. 100"
              value={form.minOrder}
              onChange={(event) => setForm({ ...form, minOrder: event.target.value })}
            />
          </div>

          <div className="grid gap-2">
            <span className="text-sm font-semibold text-foreground">Discount applies to</span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "all", label: "All Products" },
                  { id: "products", label: "Selected Products" },
                  { id: "collections", label: "Selected Collections" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setForm({ ...form, appliesTo: option.id })}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition active:scale-95 ${
                    form.appliesTo === option.id
                      ? "bg-[#C9184A] text-white shadow-sm"
                      : "border border-border bg-white text-foreground/60"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {form.appliesTo === "products" && (
            <div className="grid max-h-44 gap-2 overflow-y-auto rounded-lg border border-border bg-[#FFF8F5] p-3">
              {products.map((product) => {
                const selected = form.productIds.includes(product.id);
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => setForm({ ...form, productIds: toggleInList(form.productIds, product.id) })}
                    className={`flex items-center justify-between rounded-md px-3 py-2 text-left text-sm transition active:scale-[0.99] ${
                      selected ? "bg-[#FFF0EC] font-bold text-[#C9184A]" : "bg-white text-foreground/65 hover:bg-gray-100"
                    }`}
                  >
                    <span>{product.name}</span>
                    {selected && <Check size={14} />}
                  </button>
                );
              })}
            </div>
          )}

          {form.appliesTo === "collections" && (
            <div className="grid max-h-44 gap-2 overflow-y-auto rounded-lg border border-border bg-[#FFF8F5] p-3">
              {collections.map((collection) => {
                const selected = form.collectionIds.includes(collection.id);
                return (
                  <button
                    key={collection.id}
                    type="button"
                    onClick={() => setForm({ ...form, collectionIds: toggleInList(form.collectionIds, collection.id) })}
                    className={`flex items-center justify-between rounded-md px-3 py-2 text-left text-sm transition active:scale-[0.99] ${
                      selected ? "bg-[#FFF0EC] font-bold text-[#C9184A]" : "bg-white text-foreground/65 hover:bg-gray-100"
                    }`}
                  >
                    <span>{collection.name}</span>
                    {selected && <Check size={14} />}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-3 rounded-lg border border-border bg-[#FFF8F5] p-3">
            <input
              type="checkbox"
              id="discount-active"
              checked={form.active}
              onChange={(event) => setForm({ ...form, active: event.target.checked })}
              className="h-4 w-4 rounded accent-[#C9184A]"
            />
            <label htmlFor="discount-active" className="text-sm font-semibold text-foreground">
              Active — customers can use this code
            </label>
          </div>

          {error && <p className="text-sm font-semibold text-[#A43A3A]">{error}</p>}

          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? "Save Changes" : "Add Discount"}</Button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Discount"
        message={`Delete the code "${deleteTarget?.code}"? Customers will no longer be able to use it.`}
        confirmLabel="Delete Discount"
        onConfirm={() => deleteTarget && deleteDiscount(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
