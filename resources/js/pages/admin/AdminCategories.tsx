import { useMemo, useState, type FormEvent } from "react";
import { Archive, ArchiveRestore, CheckCircle2, Edit2, ImageIcon, Plus, Trash2 } from "lucide-react";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminSearch } from "../../components/admin/AdminSearch";
import { ConfirmDialog } from "../../components/admin/ConfirmDialog";
import { ImageUpload } from "../../components/admin/ImageUpload";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Field, TextArea } from "../../components/ui/Field";
import { useStore } from "../../context/StoreContext";
import type { CategoryCardItem } from "../../types";
import { slugify } from "../../utils/format";

interface CategoryForm {
  name: string;
  copy: string;
  image: string;
}

export function AdminCategories() {
  const { categoryCards, addCategoryCard, updateCategoryCard, archiveCategoryCard, restoreCategoryCard, deleteCategoryCard } = useStore();

  const [query, setQuery] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<CategoryCardItem | null>(null);
  const [form, setForm] = useState<CategoryForm>({ name: "", copy: "", image: "" });
  const [archiveTarget, setArchiveTarget] = useState<CategoryCardItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CategoryCardItem | null>(null);
  const [actionError, setActionError] = useState("");
  const [formError, setFormError] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categoryCards;
    return categoryCards.filter((card) => card.name.toLowerCase().includes(q));
  }, [categoryCards, query]);

  const active = filtered.filter((card) => !card.archived);
  const archived = filtered.filter((card) => card.archived);

  const openCreate = () => {
    setEditingCard(null);
    setForm({ name: "", copy: "", image: "" });
    setFormError("");
    setEditorOpen(true);
  };

  const openEdit = (card: CategoryCardItem) => {
    setEditingCard(card);
    setForm({ name: card.name, copy: card.copy, image: card.image });
    setFormError("");
    setEditorOpen(true);
  };

  const handleSave = (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setFormError("Please add a category name.");
      return;
    }
    if (!form.copy.trim()) {
      setFormError("Please add a short description for the category card.");
      return;
    }
    if (!form.image.trim()) {
      setFormError("Please add an image for the category card.");
      return;
    }

    // Guard against renaming/creating a category whose slug collides with another active one.
    const collision = categoryCards.some(
      (card) =>
        card.id !== editingCard?.id &&
        !card.archived &&
        slugify(card.name) === slugify(form.name.trim()),
    );
    if (collision) {
      setFormError("Another active category already uses this name — choose a different one.");
      return;
    }

    if (editingCard) {
      updateCategoryCard(editingCard.id, {
        name: form.name.trim(),
        copy: form.copy.trim(),
        image: form.image,
      });
    } else {
      addCategoryCard({ name: form.name.trim(), copy: form.copy.trim(), image: form.image });
    }
    setEditorOpen(false);
  };

  const renderCard = (card: CategoryCardItem) => (
    <article
      key={card.id}
      className={`overflow-hidden rounded-xl border bg-white shadow-sm transition duration-300 hover:shadow-md ${
        card.archived ? "border-dashed border-gray-300 opacity-70" : "border-border"
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#FFF0EC]">
        <img src={card.image} alt={`${card.name} category`} className="h-full w-full object-cover" />
        <span className="absolute left-3 top-3 flex items-center gap-1 rounded-md bg-[#1A0A0E]/70 px-2.5 py-1 text-xs font-bold text-white backdrop-blur-sm">
          {card.archived ? <ArchiveRestore size={12} /> : <ImageIcon size={12} />}
          {card.archived ? "Archived" : card.slug ? `/${card.slug}` : "Active"}
        </span>
      </div>
      <div className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-foreground">{card.name}</h2>
          {card.archived ? <Badge tone="neutral">Archived</Badge> : <Badge tone="emerald">Active</Badge>}
        </div>
        <p className="mt-1 text-sm leading-6 text-foreground/65">{card.copy}</p>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
          <Button variant="outline" size="sm" onClick={() => openEdit(card)} className="flex items-center gap-1.5">
            <Edit2 size={14} /> Edit
          </Button>
          {card.archived ? (
            <Button variant="secondary" size="sm" onClick={() => restoreCategoryCard(card.id)} className="flex items-center gap-1.5">
              <ArchiveRestore size={14} /> Restore
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setArchiveTarget(card)}
              className="flex items-center gap-1.5 text-[#A43A3A] hover:bg-[#FBEAEA]"
            >
              <Archive size={14} /> Archive
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setActionError("");
              setDeleteTarget(card);
            }}
            className="flex items-center gap-1.5 text-red-600 hover:bg-red-50"
          >
            <Trash2 size={14} /> Delete
          </Button>
        </div>
      </div>
    </article>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <AdminHeader
          title="Categories"
          copy="Manage the categories shown on the homepage and shop — names, descriptions, images, and archiving."
        />
        <Button onClick={openCreate} className="flex items-center gap-2">
          <Plus size={18} /> Add Category
        </Button>
      </div>

      <div className="mb-5">
        <AdminSearch value={query} onChange={setQuery} placeholder="Search categories..." />
      </div>

      {actionError && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {actionError}
        </div>
      )}

      {active.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{active.map(renderCard)}</div>
      )}
      {active.length === 0 && !archived.length && (
        <div className="rounded-lg border border-dashed border-border bg-white/60 py-16 text-center text-foreground/50">
          No categories yet — add your first one above.
        </div>
      )}

      {archived.length > 0 && (
        <>
          <h3 className="mt-10 mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-foreground/45">
            <Archive size={15} /> Archived ({archived.length})
          </h3>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{archived.map(renderCard)}</div>
        </>
      )}

      <p className="mt-5 flex items-center gap-1.5 text-xs font-semibold text-foreground/45">
        <CheckCircle2 size={13} className="text-[#2F6F73]" /> Renaming a category updates its products too, and all
        changes appear instantly on the homepage and shop.
      </p>

      {/* CREATE / EDIT MODAL */}
      <AdminModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingCard ? "Edit Category" : "Add Category"}
        subtitle="Name, description, and card image shown across the website"
      >
        <form onSubmit={handleSave} className="grid gap-4">
          <Field
            label="Category Name *"
            placeholder="e.g. Wax Melts"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            required
          />
          <TextArea
            label="Category Description *"
            placeholder="A short line shown on the category card..."
            value={form.copy}
            onChange={(event) => setForm({ ...form, copy: event.target.value })}
            required
          />

          <ImageUpload
            label="Category Image"
            value={form.image}
            onChange={(dataUrl) => setForm({ ...form, image: dataUrl })}
          />

          {formError && (
            <p className="rounded-lg border border-[#C9184A]/25 bg-[#FFF0EC] px-4 py-2.5 text-sm font-semibold text-[#C9184A]">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingCard ? "Save Changes" : "Add Category"}</Button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Archive Category"
        message={`Archive the category "${archiveTarget?.name}"? It will disappear from the homepage and shop filters, but you can restore it anytime. Products in this category are kept.`}
        confirmLabel="Archive Category"
        onConfirm={() => archiveTarget && archiveCategoryCard(archiveTarget.id)}
        onCancel={() => setArchiveTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Category Permanently"
        message={`Permanently delete "${deleteTarget?.name}" and remove its image from the server? This action cannot be undone.`}
        confirmLabel="Delete Permanently"
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            setActionError("");
            await deleteCategoryCard(deleteTarget.id);
          } catch (err) {
            setActionError(err instanceof Error && err.message ? err.message : "Unable to delete category.");
          } finally {
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
