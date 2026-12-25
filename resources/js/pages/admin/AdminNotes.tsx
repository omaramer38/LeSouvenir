import { useState, type FormEvent } from "react";
import { Archive, ArchiveRestore, Edit2, Pin, Plus, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { AdminModal } from "../../components/admin/AdminModal";
import { ConfirmDialog } from "../../components/admin/ConfirmDialog";
import { Button } from "../../components/ui/Button";
import { Field, TextArea } from "../../components/ui/Field";
import { useStore } from "../../context/StoreContext";
import type { Note, NoteColor } from "../../types";
import { formatDate } from "../../utils/format";

const noteColors: Record<NoteColor, { bg: string; chip: string; border: string }> = {
  yellow: { bg: "bg-[#FDF3C7]", chip: "bg-[#E8D98A]", border: "border-[#E8D98A]" },
  pink: { bg: "bg-[#FCDDE3]", chip: "bg-[#F4B7C6]", border: "border-[#F4B7C6]" },
  green: { bg: "bg-[#DBEDDD]", chip: "bg-[#AED6B5]", border: "border-[#AED6B5]" },
  blue: { bg: "bg-[#DCE8F7]", chip: "bg-[#B3CAE8]", border: "border-[#B3CAE8]" },
  purple: { bg: "bg-[#E9E0F5]", chip: "bg-[#CBB7E6]", border: "border-[#CBB7E6]" },
};

const colorOptions: { id: NoteColor; label: string; swatch: string }[] = [
  { id: "yellow", label: "Yellow", swatch: "bg-[#FDF3C7] border-[#E8D98A]" },
  { id: "pink", label: "Pink", swatch: "bg-[#FCDDE3] border-[#F4B7C6]" },
  { id: "green", label: "Green", swatch: "bg-[#DBEDDD] border-[#AED6B5]" },
  { id: "blue", label: "Blue", swatch: "bg-[#DCE8F7] border-[#B3CAE8]" },
  { id: "purple", label: "Purple", swatch: "bg-[#E9E0F5] border-[#CBB7E6]" },
];

export function AdminNotes() {
  const { notes, addNote, updateNote, deleteNote, toggleNotePin, toggleNoteArchive } = useStore();
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [form, setForm] = useState({ title: "", description: "", color: "yellow" as NoteColor });
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const activeNotes = notes
    .filter((note) => (showArchived ? note.archived : !note.archived))
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (a.date < b.date ? 1 : -1));

  const handleTogglePin = async (id: string) => {
    setActionError("");
    try {
      await toggleNotePin(id);
    } catch (err) {
      setActionError(err instanceof Error && err.message ? err.message : "Unable to update note pin status.");
    }
  };

  const handleToggleArchive = async (id: string) => {
    setActionError("");
    try {
      await toggleNoteArchive(id);
    } catch (err) {
      setActionError(err instanceof Error && err.message ? err.message : "Unable to archive note.");
    }
  };

  const handleDeleteNote = async (id: string) => {
    setActionError("");
    try {
      await deleteNote(id);
    } catch (err) {
      setActionError(err instanceof Error && err.message ? err.message : "Unable to delete note.");
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ title: "", description: "", color: "yellow" });
    setError("");
    setModalOpen(true);
  };

  const openEdit = (note: Note) => {
    setEditing(note);
    setForm({ title: note.title, description: note.description, color: note.color });
    setError("");
    setModalOpen(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("Please add a title.");
      return;
    }
    const date = new Date().toISOString().slice(0, 10);
    try {
      if (editing) {
        await updateNote({ ...editing, title: form.title.trim(), description: form.description.trim(), color: form.color });
      } else {
        await addNote({ title: form.title.trim(), description: form.description.trim(), color: form.color, date });
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Unable to save note.");
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <AdminHeader
          title="Notes"
          copy="A friendly little space for ideas, restocks, and reminders — pin what matters, archive the rest."
        />
        <div className="flex flex-wrap gap-2">
          <Button variant={showArchived ? "primary" : "outline"} onClick={() => setShowArchived((value) => !value)}>
            <ArchiveRestore size={16} /> {showArchived ? "Show Active" : "Archived"}
          </Button>
          <Button onClick={openCreate} className="flex items-center gap-2">
            <Plus size={18} /> Add Note
          </Button>
        </div>
      </div>

      {actionError && (
        <div className="mb-4 rounded-lg border border-[#A43A3A]/30 bg-[#FFF0F0] px-4 py-3 text-sm font-semibold text-[#A43A3A]">
          {actionError}
        </div>
      )}

      {activeNotes.length === 0 ? (
        <div className="grid place-items-center rounded-xl border border-dashed border-border bg-white/60 py-20 text-center">
          <div>
            <p className="font-display text-2xl font-bold text-foreground">
              {showArchived ? "Nothing archived yet" : "No notes yet"}
            </p>
            <p className="mt-2 text-sm text-foreground/55">
              {showArchived ? "Notes you archive will appear here." : "Tap “Add Note” to jot down your first idea."}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {activeNotes.map((note, index) => {
            const palette = noteColors[note.color];
            return (
              <motion.article
                key={note.id}
                initial={{ opacity: 0, y: 16, rotate: -1 }}
                animate={{ opacity: 1, y: 0, rotate: index % 2 === 0 ? -0.8 : 0.8 }}
                transition={{ delay: Math.min(index * 0.05, 0.3) }}
                className={`relative flex min-h-52 flex-col rounded-lg border p-5 shadow-md transition duration-300 hover:-translate-y-1 hover:shadow-lg ${palette.bg} ${palette.border}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-xl font-bold leading-snug text-foreground/90">{note.title}</h3>
                  <div className="flex items-center gap-1">
                    {note.pinned && (
                      <span className={`grid h-7 w-7 place-items-center rounded-full ${palette.chip} text-foreground/70`} title="Pinned">
                        <Pin size={13} className="fill-current" />
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-2 flex-1 whitespace-pre-line text-sm leading-6 text-foreground/70">{note.description}</p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground/50">{formatDate(note.date)}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleTogglePin(note.id)}
                      title={note.pinned ? "Unpin" : "Pin"}
                      className={`grid h-8 w-8 place-items-center rounded-full transition active:scale-90 ${
                        note.pinned ? `${palette.chip} text-[#C9184A]` : "text-foreground/50 hover:bg-white/70"
                      }`}
                    >
                      <Pin size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(note)}
                      title="Edit"
                      className="grid h-8 w-8 place-items-center rounded-full text-foreground/50 transition hover:bg-white/70 active:scale-90"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleArchive(note.id)}
                      title={note.archived ? "Unarchive" : "Archive"}
                      className="grid h-8 w-8 place-items-center rounded-full text-foreground/50 transition hover:bg-white/70 active:scale-90"
                    >
                      {note.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(note)}
                      title="Delete"
                      className="grid h-8 w-8 place-items-center rounded-full text-foreground/50 transition hover:bg-white/70 hover:text-[#A43A3A] active:scale-90"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Note" : "Add Note"}
        subtitle="A colorful sticky note for your ideas"
      >
        <form onSubmit={submit} className="grid gap-4">
          <Field
            label="Title *"
            placeholder="e.g. Restock wax melts"
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
          />
          <TextArea
            label="Description"
            placeholder="Write your thought here..."
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
          <div className="grid gap-2">
            <span className="text-sm font-semibold text-foreground">Note color</span>
            <div className="flex flex-wrap gap-2">
              {colorOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setForm({ ...form, color: option.id })}
                  className={`flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-bold transition active:scale-95 ${
                    form.color === option.id ? "border-[#C9184A] shadow-sm" : "border-transparent"
                  }`}
                >
                  <span className={`h-4 w-4 rounded-full border ${option.swatch}`} />
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="text-sm font-semibold text-[#A43A3A]">{error}</p>}
          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? "Save Changes" : "Add Note"}</Button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Note"
        message={`Delete the note "${deleteTarget?.title}"? This cannot be undone.`}
        confirmLabel="Delete Note"
        onConfirm={() => {
          if (deleteTarget) {
            void handleDeleteNote(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
