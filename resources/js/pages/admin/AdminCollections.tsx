import { useMemo, useState } from "react";
import { Plus, Edit2, Trash2, Eye, EyeOff, Layers, Check, PackagePlus } from "lucide-react";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminSearch } from "../../components/admin/AdminSearch";
import { ConfirmDialog } from "../../components/admin/ConfirmDialog";
import { ImageUpload } from "../../components/admin/ImageUpload";
import { ProductEditor } from "../../components/admin/ProductEditor";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Field, TextArea } from "../../components/ui/Field";
import { useStore } from "../../context/StoreContext";
import type { Collection } from "../../types";

export function AdminCollections() {
  const { collections, products, addCollection, updateCollection, deleteCollection, toggleCollectionVisibility } = useStore();

  const [query, setQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Collection | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productCollection, setProductCollection] = useState<string | undefined>();

  const [form, setForm] = useState({
    name: "",
    type: "Core" as "Core" | "Seasonal" | "Festival",
    description: "",
    image: "https://images.unsplash.com/photo-1607344645866-009c7d92d265?w=1200&h=750&fit=crop&auto=format",
    accent: "#C9184A",
    productSlugs: [] as string[],
    visible: true,
    displayOrder: 1,
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return collections;
    return collections.filter((col) => col.name.toLowerCase().includes(q));
  }, [collections, query]);

  const openCreateModal = () => {
    setEditingCollection(null);
    setForm({
      name: "",
      type: "Core",
      description: "",
      image: "https://images.unsplash.com/photo-1607344645866-009c7d92d265?w=1200&h=750&fit=crop&auto=format",
      accent: "#C9184A",
      productSlugs: [],
      visible: true,
      displayOrder: collections.length + 1,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (col: Collection) => {
    setEditingCollection(col);
    setForm({
      name: col.name,
      type: col.type,
      description: col.description,
      image: col.image,
      accent: col.accent,
      productSlugs: col.productSlugs || [],
      visible: col.visible !== false,
      displayOrder: col.displayOrder || 1,
    });
    setIsModalOpen(true);
  };

  const openAddProduct = (collection: Collection) => {
    setProductCollection(collection.name);
    setProductModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    try {
      if (editingCollection) {
        await updateCollection({
          ...editingCollection,
          name: form.name,
          type: form.type,
          description: form.description,
          image: form.image,
          accent: form.accent,
          productSlugs: form.productSlugs,
          visible: form.visible,
          displayOrder: form.displayOrder,
        });
      } else {
        await addCollection({
          name: form.name,
          type: form.type,
          description: form.description,
          image: form.image,
          accent: form.accent,
          productSlugs: form.productSlugs,
          visible: form.visible,
          displayOrder: form.displayOrder,
        });
      }

      setIsModalOpen(false);
    } catch (err) {
      window.alert(err instanceof Error && err.message ? err.message : "Unable to save collection.");
    }
  };

  const toggleProductInCollection = (slug: string) => {
    setForm((prev) => ({
      ...prev,
      productSlugs: prev.productSlugs.includes(slug)
        ? prev.productSlugs.filter((s) => s !== slug)
        : [...prev.productSlugs, slug],
    }));
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <AdminHeader
          title="Collections"
          copy="Create collections, assign products, and add new products straight from inside a collection."
        />
        <Button onClick={openCreateModal} className="flex items-center gap-2">
          <Plus size={18} /> Add Collection
        </Button>
      </div>

      <div className="mb-5">
        <AdminSearch value={query} onChange={setQuery} placeholder="Search collections..." />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {filtered.map((collection) => (
          <article
            key={collection.id || collection.slug}
            className={`relative overflow-hidden rounded-xl border bg-white shadow-sm transition duration-300 hover:shadow-md ${
              collection.visible === false ? "border-dashed border-gray-300 opacity-65" : "border-border"
            }`}
          >
            <div className="relative h-48 w-full overflow-hidden bg-gray-100">
              <img src={collection.image} alt={collection.name} className="h-full w-full object-cover" />
              <div className="absolute top-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleCollectionVisibility(collection.id)}
                  className={`grid h-9 w-9 place-items-center rounded-lg shadow-md transition active:scale-90 ${
                    collection.visible !== false ? "bg-emerald-600 text-white" : "bg-gray-800 text-white/70"
                  }`}
                  title={collection.visible !== false ? "Visible (Click to hide)" : "Hidden (Click to show)"}
                >
                  {collection.visible !== false ? <Eye size={18} /> : <EyeOff size={18} />}
                </button>
              </div>
            </div>

            <div className="p-6">
              <div className="flex items-center justify-between">
                <Badge tone={collection.type === "Festival" ? "gold" : collection.type === "Seasonal" ? "sage" : "rose"}>
                  {collection.type}
                </Badge>
                <span className="text-xs text-foreground/50 font-semibold">Order: #{collection.displayOrder || 1}</span>
              </div>

              <h2 className="mt-3 font-display text-2xl font-bold text-foreground">{collection.name}</h2>
              <p className="mt-2 text-sm leading-6 text-foreground/65">{collection.description}</p>

              <div className="mt-4 flex items-center gap-2 text-xs text-foreground/60">
                <Layers size={14} />
                <span>{collection.productSlugs?.length || 0} Products Assigned</span>
              </div>

              <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">
                <Button variant="outline" size="sm" onClick={() => openEditModal(collection)} className="flex items-center gap-1.5">
                  <Edit2 size={14} /> Edit & Assign Products
                </Button>
                <Button variant="secondary" size="sm" onClick={() => openAddProduct(collection)} className="flex items-center gap-1.5">
                  <PackagePlus size={14} /> Add Product
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeleteTarget(collection)}
                  className="flex items-center gap-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 size={14} /> Delete
                </Button>
              </div>
            </div>
          </article>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full rounded-lg border border-dashed border-border bg-white/60 py-16 text-center text-foreground/50">
            No collections match your search.
          </div>
        )}
      </div>

      {/* CREATE / EDIT MODAL */}
      <AdminModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCollection ? "Edit Collection" : "Add Collection"}
        subtitle="Set up a collection and assign products to it"
        wide
      >
        <form onSubmit={handleSave} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Collection Title *"
              placeholder="e.g. Autumn Harvest"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-foreground">Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as "Core" | "Seasonal" | "Festival" })}
                className="min-h-11 w-full rounded-md border border-border bg-white px-3 text-sm outline-none transition focus:border-[#C9184A] focus:ring-2 focus:ring-[#C9184A]/15"
              >
                <option value="Core">Core</option>
                <option value="Seasonal">Seasonal</option>
                <option value="Festival">Festival</option>
              </select>
            </div>
          </div>

          <TextArea
            label="Description"
            placeholder="Brief summary for storefront display..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <ImageUpload
              label="Header / Card Image"
              value={form.image}
              onChange={(dataUrl) => setForm({ ...form, image: dataUrl })}
            />
            <Field
              label="Display Order (Number)"
              type="number"
              value={form.displayOrder}
              onChange={(e) => setForm({ ...form, displayOrder: parseInt(e.target.value) || 1 })}
            />
          </div>

          {/* Visibility Toggle */}
          <div className="flex items-center gap-3 rounded-lg border border-border bg-[#FFF8F5] p-3">
            <input
              type="checkbox"
              id="visibleToggle"
              checked={form.visible}
              onChange={(e) => setForm({ ...form, visible: e.target.checked })}
              className="h-4 w-4 rounded accent-[#C9184A]"
            />
            <label htmlFor="visibleToggle" className="text-sm font-semibold text-foreground cursor-pointer">
              Visible on Storefront (Uncheck to hide)
            </label>
          </div>

          {/* Assign Products Selector */}
          <div className="mt-2">
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-foreground">
              Assign Products ({form.productSlugs.length} selected)
            </label>
            <div className="grid max-h-48 gap-2 overflow-y-auto rounded-lg border border-border bg-[#FFF8F5] p-3">
              {products.map((prod) => {
                const isAssigned = form.productSlugs.includes(prod.slug);
                return (
                  <div
                    key={prod.id}
                    onClick={() => toggleProductInCollection(prod.slug)}
                    className={`flex items-center justify-between rounded-md p-2.5 text-sm transition active:scale-[0.99] ${
                      isAssigned
                        ? "border border-[#C9184A]/30 bg-[#FFF0EC] font-bold text-[#C9184A]"
                        : "cursor-pointer bg-white hover:bg-gray-100"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img src={prod.image} alt={prod.name} className="h-8 w-8 rounded object-cover" />
                      <span>{prod.name} ({prod.category})</span>
                    </div>
                    {isAssigned && <Check size={16} className="text-[#C9184A]" />}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingCollection ? "Save Changes" : "Create Collection"}</Button>
          </div>
        </form>
      </AdminModal>

      {/* Add product inside collection */}
      <ProductEditor
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        product={null}
        presetCollection={productCollection}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Collection"
        message={`Delete the collection "${deleteTarget?.name}"? Products inside it will not be deleted.`}
        confirmLabel="Delete Collection"
        onConfirm={() => deleteTarget && deleteCollection(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
