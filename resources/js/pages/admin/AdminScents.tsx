import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Edit2, Plus, RotateCcw, Trash2 } from "lucide-react";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminSearch } from "../../components/admin/AdminSearch";
import { AdminTable, AdminTd, AdminTh, AdminTHead } from "../../components/admin/AdminTable";
import { ConfirmDialog } from "../../components/admin/ConfirmDialog";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Field, TextArea } from "../../components/ui/Field";
import { useStore } from "../../context/StoreContext";
import type { Scent } from "../../types";

export function AdminScents() {
  const { scents, products, addScent, updateScent, deleteScent } = useStore();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [usageFilter, setUsageFilter] = useState<"all" | "used" | "unused">("all");
  const [sortBy, setSortBy] = useState<"name_asc" | "usage_desc" | "usage_asc">("name_asc");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Scent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Scent | null>(null);
  const [form, setForm] = useState({ name: "", description: "", active: true });
  const [error, setError] = useState("");

  // Precompute usage counts once instead of scanning all products per row render
  const usageMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const product of products) {
      const seenForProduct = new Set<string>();
      for (const variant of product.availableScents ?? []) {
        const key = variant.id || variant.name;
        if (!key || seenForProduct.has(key)) continue;
        seenForProduct.add(key);
        map.set(variant.id, (map.get(variant.id) ?? 0) + 1);
        if (variant.name && variant.name !== variant.id) {
          map.set(variant.name, (map.get(variant.name) ?? 0) + 1);
        }
      }
    }
    return map;
  }, [products]);

  const getUsageCount = (scent: Scent) => usageMap.get(scent.id) ?? usageMap.get(scent.name) ?? 0;

  const activeCount = useMemo(() => scents.filter((s) => s.active).length, [scents]);
  const usedCount = useMemo(() => scents.filter((s) => getUsageCount(s) > 0).length, [scents, usageMap]);

  const hasActiveFilters =
    query.trim() !== "" || statusFilter !== "all" || usageFilter !== "all" || sortBy !== "name_asc";

  const resetFilters = () => {
    setQuery("");
    setStatusFilter("all");
    setUsageFilter("all");
    setSortBy("name_asc");
    setPage(1);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = scents.filter((scent) => {
      if (q) {
        const haystack = `${scent.name} ${scent.description ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (statusFilter === "active" && !scent.active) return false;
      if (statusFilter === "inactive" && scent.active) return false;
      const used = getUsageCount(scent);
      if (usageFilter === "used" && used === 0) return false;
      if (usageFilter === "unused" && used > 0) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "usage_desc") return getUsageCount(b) - getUsageCount(a) || a.name.localeCompare(b.name);
      if (sortBy === "usage_asc") return getUsageCount(a) - getUsageCount(b) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
  }, [scents, query, statusFilter, usageFilter, sortBy, usageMap]);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, usageFilter, sortBy, perPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const paginated = useMemo(
    () => filtered.slice(startIndex, startIndex + perPage),
    [filtered, startIndex, perPage],
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", description: "", active: true });
    setError("");
    setModalOpen(true);
  };

  const openEdit = (scent: Scent) => {
    setEditing(scent);
    setForm({ name: scent.name, description: scent.description ?? "", active: scent.active });
    setError("");
    setModalOpen(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Please add a scent name.");
      return;
    }
    try {
      if (editing) {
        await updateScent({
          ...editing,
          name: form.name.trim(),
          description: form.description.trim(),
          active: form.active,
        });
      } else {
        await addScent({
          name: form.name.trim(),
          description: form.description.trim(),
          active: form.active,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Unable to save scent.");
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <AdminHeader
          title="Scents"
          copy="Manage fragrances available across all product categories. Inactive scents stay linked to existing products but won't appear for new ones."
        />
        <Button onClick={openCreate} className="flex items-center gap-2">
          <Plus size={18} /> Add Scent
        </Button>
      </div>

      {/* Summary + Filter Bar */}
      <div className="mb-4 grid gap-3 rounded-xl border border-border bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[220px] flex-1">
            <AdminSearch value={query} onChange={setQuery} placeholder="Search scents or notes..." />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-foreground/60">
            <span className="rounded-full bg-[#FFF8F5] px-2.5 py-1 border border-border">
              {scents.length} total
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700 border border-emerald-200">
              {activeCount} active
            </span>
            <span className="rounded-full bg-[#FFF0EC] px-2.5 py-1 text-[#C9184A] border border-[#C9184A]/20">
              {usedCount} linked
            </span>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            aria-label="Filter by status"
            className="h-10 rounded-lg border border-border bg-[#FFF8F5]/60 px-3 text-xs font-semibold text-foreground outline-none transition focus:border-[#C9184A]"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          <select
            value={usageFilter}
            onChange={(e) => setUsageFilter(e.target.value as typeof usageFilter)}
            aria-label="Filter by usage"
            className="h-10 rounded-lg border border-border bg-[#FFF8F5]/60 px-3 text-xs font-semibold text-foreground outline-none transition focus:border-[#C9184A]"
          >
            <option value="all">All Usage</option>
            <option value="used">Used in Products</option>
            <option value="unused">Not Used Yet</option>
          </select>

          <div className="flex gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort scents"
              className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-[#FFF8F5]/60 px-3 text-xs font-semibold text-foreground outline-none transition focus:border-[#C9184A]"
            >
              <option value="name_asc">Name (A–Z)</option>
              <option value="usage_desc">Most Used</option>
              <option value="usage_asc">Least Used</option>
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

      <AdminTable minWidth={640}>
        <AdminTHead>
          <AdminTh>Name &amp; Notes</AdminTh>
          <AdminTh className="w-28">Status</AdminTh>
          <AdminTh className="w-28 text-center">Products</AdminTh>
          <AdminTh className="w-28 text-right">Actions</AdminTh>
        </AdminTHead>
        <tbody className="divide-y divide-border">
          {paginated.map((scent) => {
            const count = getUsageCount(scent);
            return (
              <tr key={scent.id} className="transition hover:bg-[#FFF8F5]/60">
                <AdminTd className="max-w-md py-2.5">
                  <p className="font-bold text-foreground leading-tight">{scent.name}</p>
                  {scent.description && (
                    <p title={scent.description} className="mt-0.5 truncate text-xs text-foreground/55">
                      {scent.description}
                    </p>
                  )}
                </AdminTd>
                <AdminTd className="py-2.5">
                  <button
                    type="button"
                    onClick={() => updateScent({ ...scent, active: !scent.active })}
                    title={scent.active ? "Click to deactivate" : "Click to activate"}
                    className="transition active:scale-95"
                  >
                    {scent.active ? <Badge tone="emerald">Active</Badge> : <Badge tone="neutral">Inactive</Badge>}
                  </button>
                </AdminTd>
                <AdminTd className="py-2.5 text-center">
                  <span
                    className={`inline-flex min-w-8 justify-center rounded-full px-2 py-0.5 text-xs font-bold ${
                      count > 0 ? "bg-[#FFF0EC] text-[#C9184A]" : "bg-[#F5EDE8] text-foreground/45"
                    }`}
                  >
                    {count}
                  </span>
                </AdminTd>
                <AdminTd className="py-2.5">
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(scent)}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-[#C9184A]/40 hover:bg-[#FFF0EC] hover:text-[#C9184A] active:scale-90"
                      aria-label={`Edit ${scent.name}`}
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(scent)}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-red-200 hover:bg-red-50 hover:text-[#A43A3A] active:scale-90"
                      aria-label={`Delete ${scent.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </AdminTd>
              </tr>
            );
          })}
          {filtered.length === 0 && (
            <tr>
              <AdminTd colSpan={4} className="py-12 text-center text-foreground/50">
                No scents match your filters.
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
              Showing {startIndex + 1}–{Math.min(startIndex + perPage, filtered.length)} of {filtered.length}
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
            <span className="px-2 font-bold text-foreground">
              {safePage} / {totalPages}
            </span>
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

      <p className="mt-3 text-xs text-foreground/50">
        Deactivating a scent keeps it linked to existing products while hiding it from the picker for new products.
      </p>

      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Scent" : "Add Scent"}
        subtitle="A fragrance available across your product catalog"
      >
        <form onSubmit={submit} className="grid gap-4">
          <Field
            label="Scent Name *"
            placeholder="e.g. Velvet Vanilla"
            maxLength={80}
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <div>
            <TextArea
              label="Description / Notes (optional)"
              placeholder="e.g. Top notes, heart notes, and base notes..."
              maxLength={255}
              rows={3}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
            <p className="mt-1 text-right text-[11px] text-foreground/45">{form.description.length}/255</p>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-border bg-[#FFF8F5] p-3">
            <input
              type="checkbox"
              id="scent-active"
              checked={form.active}
              onChange={(event) => setForm({ ...form, active: event.target.checked })}
              className="h-4 w-4 rounded accent-[#C9184A]"
            />
            <label htmlFor="scent-active" className="text-sm font-semibold text-foreground">
              Active — available for newly created products
            </label>
          </div>
          {error && <p className="text-sm font-semibold text-[#A43A3A]">{error}</p>}
          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? "Save Changes" : "Add Scent"}</Button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Scent"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? It will also be removed from products that use it.`}
        confirmLabel="Delete Scent"
        onConfirm={() => deleteTarget && deleteScent(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
