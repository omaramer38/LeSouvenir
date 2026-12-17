import { useMemo, useState, type FormEvent } from "react";
import { CheckCircle2, Mail, Send, Tag } from "lucide-react";
import { motion } from "motion/react";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminSearch } from "../../components/admin/AdminSearch";
import { AdminTable, AdminTd, AdminTh, AdminTHead } from "../../components/admin/AdminTable";
import { Button } from "../../components/ui/Button";
import { Field, TextArea } from "../../components/ui/Field";
import { apiAdminSendOfferEmail } from "../../api/endpoints";
import { useStore } from "../../context/StoreContext";
import { formatCurrency } from "../../utils/format";

export function AdminCustomers() {
  const { customers, discounts } = useStore();
  const [query, setQuery] = useState("");
  const [emailOpen, setEmailOpen] = useState(false);
  const [form, setForm] = useState({
    subject: "",
    headline: "",
    message: "",
    couponCode: "",
    ctaText: "Shop the Collection",
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ sent: number; failed: number; total: number } | null>(null);

  const activeCoupons = useMemo(() => discounts.filter((d) => d.active), [discounts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((customer) =>
      [customer.name, customer.email, customer.phone ?? ""].some((field) => field.toLowerCase().includes(q)),
    );
  }, [customers, query]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.subject.trim() || !form.headline.trim() || !form.message.trim()) return;
    setError("");
    setSending(true);
    try {
      const res = await apiAdminSendOfferEmail({
        subject: form.subject.trim(),
        headline: form.headline.trim(),
        message: form.message.trim(),
        coupon_code: form.couponCode.trim() || undefined,
        cta_text: form.ctaText.trim() || undefined,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Failed to send offer emails.");
    } finally {
      setSending(false);
    }
  };

  const closeModal = () => {
    setEmailOpen(false);
    setResult(null);
    setError("");
    setForm({ subject: "", headline: "", message: "", couponCode: "", ctaText: "Shop the Collection" });
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <AdminHeader
          title="Customers"
          copy="Everyone who shops with you — registered accounts and guest checkouts — in one list."
        />
        <Button onClick={() => setEmailOpen(true)} className="flex items-center gap-2">
          <Send size={17} /> Send Email
        </Button>
      </div>

      <div className="mb-5">
        <AdminSearch value={query} onChange={setQuery} placeholder="Search by name, email, or phone..." />
      </div>

      <AdminTable minWidth={680}>
        <AdminTHead>
          <AdminTh>Name</AdminTh>
          <AdminTh>Email</AdminTh>
          <AdminTh>Phone</AdminTh>
          <AdminTh>Orders Count</AdminTh>
          <AdminTh>Total Spent</AdminTh>
        </AdminTHead>
        <tbody className="divide-y divide-border">
          {filtered.map((customer) => (
            <tr key={customer.id} className="transition hover:bg-[#FFF8F5]/60">
              <AdminTd className="font-bold text-foreground">{customer.name}</AdminTd>
              <AdminTd className="text-foreground/70">{customer.email}</AdminTd>
              <AdminTd className="text-foreground/70">{customer.phone || "—"}</AdminTd>
              <AdminTd className="font-semibold">{customer.orders}</AdminTd>
              <AdminTd className="font-bold text-[#C9184A]">{formatCurrency(customer.spent)}</AdminTd>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <AdminTd colSpan={5} className="py-12 text-center text-foreground/50">No customers match your search.</AdminTd>
            </tr>
          )}
        </tbody>
      </AdminTable>

      <AdminModal
        open={emailOpen}
        onClose={closeModal}
        title="Send Offer / Newsletter"
        subtitle="Send a branded promotional email to registered & guest customers"
      >
        {result ? (
          <div className="grid place-items-center py-8 text-center">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="grid h-14 w-14 place-items-center rounded-full bg-[#E3F2E9] text-[#2E7D57]"
            >
              <CheckCircle2 size={28} />
            </motion.div>
            <p className="mt-4 font-display text-xl font-bold text-foreground">Campaign Completed</p>
            <p className="mt-1 text-sm text-foreground/65">
              Sent to <strong className="text-[#2E7D57]">{result.sent}</strong> of {result.total} customer emails
              {result.failed > 0 ? ` (${result.failed} failed)` : ""}.
            </p>
            <Button onClick={closeModal} className="mt-5">Done</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600">
                {error}
              </div>
            )}
            <Field
              label="Email Subject *"
              placeholder="e.g. Weekend Ritual Offer — 20% Off ✨"
              value={form.subject}
              onChange={(event) => setForm({ ...form, subject: event.target.value })}
              required
            />
            <Field
              label="Banner Headline *"
              placeholder="e.g. A Special Gift for Your Space"
              value={form.headline}
              onChange={(event) => setForm({ ...form, headline: event.target.value })}
              required
            />
            <TextArea
              label="Offer Details *"
              placeholder="Write your offer, new drop details, or seasonal announcement..."
              rows={5}
              value={form.message}
              onChange={(event) => setForm({ ...form, message: event.target.value })}
              required
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Field
                  label="Promo Code (Optional)"
                  placeholder="e.g. WELCOME10"
                  value={form.couponCode}
                  onChange={(event) => setForm({ ...form, couponCode: event.target.value.toUpperCase() })}
                />
                {activeCoupons.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {activeCoupons.slice(0, 4).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setForm({ ...form, couponCode: c.code })}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-[#FFF8F5] px-2.5 py-0.5 text-[11px] font-bold text-[#C9184A] hover:bg-[#FFF0EC]"
                      >
                        <Tag size={10} /> {c.code}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <Field
                label="Button Text"
                placeholder="Shop the Collection"
                value={form.ctaText}
                onChange={(event) => setForm({ ...form, ctaText: event.target.value })}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-[#FFF8F5] p-3 text-xs text-foreground/60">
              <span className="flex items-center gap-2">
                <Mail size={14} /> Recipients
              </span>
              <span className="font-bold text-foreground">All customers with valid email</span>
            </div>
            <div className="flex justify-end gap-3 border-t border-border pt-4">
              <Button type="button" variant="outline" onClick={closeModal} disabled={sending}>
                Cancel
              </Button>
              <Button type="submit" disabled={sending}>
                <Send size={15} /> {sending ? "Sending..." : "Send Offer Email"}
              </Button>
            </div>
          </form>
        )}
      </AdminModal>
    </>
  );
}
