import { useMemo, useState, type FormEvent } from "react";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminSearch } from "../../components/admin/AdminSearch";
import { AdminTable, AdminTd, AdminTh, AdminTHead } from "../../components/admin/AdminTable";
import { ConfirmDialog } from "../../components/admin/ConfirmDialog";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { useStore } from "../../context/StoreContext";
import type { Scent } from "../../types";

export function AdminScents() {
  const { scents, products, addScent, updateScent, deleteScent } = useStore();
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Scent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Scent | null>(null);
  const [form, setForm] = useState({ name: "", description: "", active: true });
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return scents;
    return scents.filter((scent) => scent.name.toLowerCase().includes(q));
  }, [scents, query]);

  const usageCount = (scent: Scent) =>
    products.filter((product) =>
      product.availableScents?.some((variant) => variant.id === scent.id || variant.name === scent.name),
    ).length;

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
        await updateScent({ ...editing, name: form.name.trim(), description: form.description.trim(), active: form.active });
      } else {
        await addScent({ name: form.name.trim(), description: form.description.trim(), active: form.active });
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
          copy="Manage the fragrance names behind your wax melts. Inactive scents stay linked to existing products but won't appear for new ones."
        />
        <Button onClick={openCreate} className="flex items-center gap-2">
          <Plus size={18} /> Add Scent
        </Button>
      </div>

      <div className="mb-5">
        <AdminSearch value={query} onChange={setQuery} placeholder="Search scents..." />
      </div>

      <AdminTable minWidth={560}>
        <AdminTHead>
          <AdminTh>Name</AdminTh>
          <AdminTh>Status</AdminTh>
          <AdminTh>Products Using It</AdminTh>
          <AdminTh className="text-right">Actions</AdminTh>
        </AdminTHead>
        <tbody className="divide-y divide-border">
          {filtered.map((scent) => (
            <tr key={scent.id} className="transition hover:bg-[#FFF8F5]/60">
              <AdminTd>
                <p className="font-bold text-foreground">{scent.name}</p>
                {scent.description && <p className="text-xs text-foreground/55">{scent.description}</p>}
              </AdminTd>
              <AdminTd>
                <button
                  type="button"
                  onClick={() => updateScent({ ...scent, active: !scent.active })}
                  title={scent.active ? "Click to deactivate" : "Click to activate"}
                  className="transition active:scale-95"
                >
                  {scent.active ? <Badge tone="emerald">Active</Badge> : <Badge tone="neutral">Inactive</Badge>}
                </button>
              </AdminTd>
              <AdminTd className="font-semibold">{usageCount(scent)}</AdminTd>
              <AdminTd>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(scent)}
                    className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-[#C9184A]/40 hover:bg-[#FFF0EC] hover:text-[#C9184A] active:scale-90"
                    aria-label={`Edit ${scent.name}`}
                  >
                    <Edit2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(scent)}
                    className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-red-200 hover:bg-red-50 hover:text-[#A43A3A] active:scale-90"
                    aria-label={`Delete ${scent.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </AdminTd>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <AdminTd colSpan={4} className="py-12 text-center text-foreground/50">No scents match your search.</AdminTd>
            </tr>
          )}
        </tbody>
      </AdminTable>

      <p className="mt-3 text-xs text-foreground/50">
        Deactivating a scent keeps it on existing wax melt products but removes it from the picker for new products.
      </p>

      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Scent" : "Add Scent"}
        subtitle="A fragrance name your wax melts can use"
      >
        <form onSubmit={submit} className="grid gap-4">
          <Field
            label="Scent Name *"
            placeholder="e.g. Vanilla"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <Field
            label="Description (optional)"
            placeholder="A short note for you, e.g. warm vanilla bean"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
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
