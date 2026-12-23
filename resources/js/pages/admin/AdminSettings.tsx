import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, Phone, Truck, CreditCard, Home as HomeIcon, FileText, Mail, Plus, Trash2, Save, Send } from "lucide-react";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { ConfirmDialog } from "../../components/admin/ConfirmDialog";
import { ImageUpload } from "../../components/admin/ImageUpload";
import { Button } from "../../components/ui/Button";
import { Field, TextArea } from "../../components/ui/Field";
import { apiAdminTestEmail } from "../../api/endpoints";
import { useStore } from "../../context/StoreContext";
import type { GovernorateDelivery } from "../../types";

type Tab = "contact" | "delivery" | "payment" | "mail" | "homepage" | "policies" | "data";

const tabs: { id: Tab; label: string; icon: typeof Phone }[] = [
  { id: "contact", label: "Contact", icon: Phone },
  { id: "delivery", label: "Delivery", icon: Truck },
  { id: "payment", label: "Payment", icon: CreditCard },
  { id: "mail", label: "Email & SMTP", icon: Mail },
  { id: "homepage", label: "Homepage", icon: HomeIcon },
  { id: "policies", label: "Policies", icon: FileText },
  { id: "data", label: "Data Reset", icon: AlertTriangle },
];

function SavedToast({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <span className="flex items-center gap-1.5 text-sm font-semibold text-[#2E7D57]">
      <CheckCircle2 size={16} /> Saved
    </span>
  );
}

export function AdminSettings() {
  const { settings, updateSettings, resetOperationalData } = useStore();
  const [tab, setTab] = useState<Tab>("contact");
  const [saved, setSaved] = useState(false);
  const [resetInput, setResetInput] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetResult, setResetResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Contact
  const [contact, setContact] = useState(settings.contact);
  // Delivery
  const [delivery, setDelivery] = useState(settings.delivery);
  const [newGov, setNewGov] = useState({ name: "", cost: 65 });
  // Payment
  const [payment, setPayment] = useState(settings.payment);
  // Homepage
  const [homepage, setHomepage] = useState(settings.homepage);
  // Policies
  const [policies, setPolicies] = useState(settings.policies);
  // Email & SMTP
  const [mail, setMail] = useState({
    host: settings.mail?.host ?? "",
    port: settings.mail?.port ?? 465,
    encryption: settings.mail?.encryption ?? ("ssl" as "ssl" | "tls" | "none"),
    username: settings.mail?.username ?? "",
    password: "",
    hasPassword: settings.mail?.hasPassword ?? false,
    fromAddress: settings.mail?.fromAddress ?? "",
    fromName: settings.mail?.fromName ?? "Le Souvenir",
    notificationEmail: settings.mail?.notificationEmail ?? "",
  });
  const [testTo, setTestTo] = useState(settings.mail?.notificationEmail ?? "");
  const [testingEmail, setTestingEmail] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!settings.mail) return;
    setMail((current) => ({
      ...current,
      host: settings.mail?.host ?? "",
      port: settings.mail?.port ?? 465,
      encryption: settings.mail?.encryption ?? "ssl",
      username: settings.mail?.username ?? "",
      hasPassword: settings.mail?.hasPassword ?? false,
      fromAddress: settings.mail?.fromAddress ?? "",
      fromName: settings.mail?.fromName ?? "Le Souvenir",
      notificationEmail: settings.mail?.notificationEmail ?? "",
    }));
    if (!testTo && settings.mail.notificationEmail) {
      setTestTo(settings.mail.notificationEmail);
    }
  }, [settings.mail]);

  useEffect(() => {
    setContact(settings.contact);
    setDelivery(settings.delivery);
    setPayment(settings.payment);
    setHomepage(settings.homepage);
    setPolicies(settings.policies);
  }, [settings.contact, settings.delivery, settings.payment, settings.homepage, settings.policies]);

  const flashSaved = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const saveContact = async (event: FormEvent) => {
    event.preventDefault();
    await updateSettings({ contact });
    flashSaved();
  };

  const saveDelivery = async (event: FormEvent) => {
    event.preventDefault();
    await updateSettings({ delivery });
    flashSaved();
  };

  const addGovernorate = () => {
    if (!newGov.name.trim()) return;
    const gov: GovernorateDelivery = { id: `gov-${Date.now()}`, name: newGov.name.trim(), cost: newGov.cost };
    setDelivery((current) => ({ ...current, governorates: [...current.governorates, gov] }));
    setNewGov({ name: "", cost: 65 });
  };

  const updateGovernorate = (id: string, patch: Partial<GovernorateDelivery>) => {
    setDelivery((current) => ({
      ...current,
      governorates: current.governorates.map((gov) => (gov.id === id ? { ...gov, ...patch } : gov)),
    }));
  };

  const removeGovernorate = (id: string) => {
    setDelivery((current) => ({
      ...current,
      governorates: current.governorates.filter((gov) => gov.id !== id),
    }));
  };

  const savePayment = async () => {
    await updateSettings({ payment });
    flashSaved();
  };

  const saveHomepage = async (event: FormEvent) => {
    event.preventDefault();
    await updateSettings({ homepage });
    flashSaved();
  };

  const savePolicies = async (event: FormEvent) => {
    event.preventDefault();
    await updateSettings({ policies });
    flashSaved();
  };

  const saveMail = async (event: FormEvent) => {
    event.preventDefault();
    await updateSettings({
      mail: {
        host: mail.host.trim(),
        port: Number(mail.port) || 465,
        encryption: mail.encryption,
        username: mail.username.trim(),
        ...(mail.password.trim() ? { password: mail.password.trim() } : {}),
        fromAddress: mail.fromAddress.trim(),
        fromName: mail.fromName.trim() || "Le Souvenir",
        notificationEmail: mail.notificationEmail.trim(),
      },
    });
    setMail((current) => ({ ...current, password: "", hasPassword: current.hasPassword || Boolean(current.password.trim()) }));
    flashSaved();
  };

  const sendTestEmail = async () => {
    if (!testTo.trim()) return;
    setTestingEmail(true);
    setTestResult(null);
    try {
      const res = await apiAdminTestEmail(testTo.trim());
      setTestResult({ ok: true, text: res.message });
    } catch (err) {
      setTestResult({
        ok: false,
        text: err instanceof Error && err.message ? err.message : "Failed to send test email.",
      });
    } finally {
      setTestingEmail(false);
    }
  };

  return (
    <>
      <AdminHeader title="Settings" copy="Manage your store's contact details, delivery, payments, homepage, and policies in one place." />

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex shrink-0 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition active:scale-95 ${
                tab === item.id
                  ? "bg-[#C9184A] text-white shadow-md shadow-[#C9184A]/25"
                  : "border border-border bg-white text-foreground/65 hover:border-[#C9184A]/35 hover:text-[#C9184A]"
              }`}
            >
              <Icon size={15} /> {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 max-w-3xl">
        {/* CONTACT */}
        {tab === "contact" && (
          <form onSubmit={saveContact} className="grid gap-4 rounded-lg border border-border bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-foreground">Contact details</h2>
              <p className="mt-1 text-sm text-foreground/60">Shown to customers on the contact page and footer.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone Number" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} />
              <Field label="WhatsApp" value={contact.whatsapp} onChange={(e) => setContact({ ...contact, whatsapp: e.target.value })} />
              <Field label="Instagram" placeholder="@lesouvenir" value={contact.instagram} onChange={(e) => setContact({ ...contact, instagram: e.target.value })} />
              <Field label="Facebook" placeholder="lesouvenir" value={contact.facebook} onChange={(e) => setContact({ ...contact, facebook: e.target.value })} />
              <Field label="TikTok" placeholder="@lesouvenir" value={contact.tiktok} onChange={(e) => setContact({ ...contact, tiktok: e.target.value })} />
              <Field
                label="Order Notification Email"
                type="email"
                placeholder="orders@lesouvenir.store"
                value={contact.notificationEmail ?? ""}
                onChange={(e) => setContact({ ...contact, notificationEmail: e.target.value })}
              />
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              <SavedToast visible={saved} />
              <Button type="submit"><Save size={15} /> Save Contact</Button>
            </div>
          </form>
        )}

        {/* DELIVERY */}
        {tab === "delivery" && (
          <form onSubmit={saveDelivery} className="grid gap-4 rounded-lg border border-border bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-foreground">Delivery</h2>
              <p className="mt-1 text-sm text-foreground/60">Set base shipping and manage per-governorate costs.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Shipping Cost"
                type="number"
                min={0}
                step={0.01}
                value={delivery.defaultShippingCost}
                onChange={(e) => setDelivery({ ...delivery, defaultShippingCost: Number(e.target.value) })}
              />
              <Field
                label="Free Shipping Above (optional)"
                type="number"
                min={0}
                step={0.01}
                placeholder="e.g. 500"
                value={delivery.freeShippingAbove ?? ""}
                onChange={(e) =>
                  setDelivery({ ...delivery, freeShippingAbove: e.target.value ? Number(e.target.value) : undefined })
                }
              />
            </div>

            <div className="grid gap-2">
              <p className="text-sm font-semibold text-foreground">Governorates</p>
              {delivery.governorates.length === 0 ? (
                <p className="rounded-md border border-dashed border-border bg-[#FFF8F5] p-4 text-sm text-foreground/55">
                  No governorates yet — add your first one below.
                </p>
              ) : (
                <div className="overflow-hidden rounded-lg border border-border">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#FFF0EC] text-xs uppercase tracking-[0.16em] text-foreground/55">
                      <tr>
                        <th className="p-3">Governorate</th>
                        <th className="p-3">Shipping Cost</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {delivery.governorates.map((gov) => (
                        <tr key={gov.id}>
                          <td className="p-3">
                            <input
                              value={gov.name}
                              onChange={(e) => updateGovernorate(gov.id, { name: e.target.value })}
                              className="h-10 w-full rounded-md border border-border bg-white px-3 text-sm outline-none focus:border-[#C9184A]"
                            />
                          </td>
                          <td className="p-3">
                            <input
                              type="number"
                              min={0}
                              value={gov.cost}
                              onChange={(e) => updateGovernorate(gov.id, { cost: Number(e.target.value) })}
                              className="h-10 w-28 rounded-md border border-border bg-white px-3 text-sm outline-none focus:border-[#C9184A]"
                            />
                          </td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() => removeGovernorate(gov.id)}
                              className="grid h-9 w-9 place-items-center rounded-lg text-foreground/60 transition hover:bg-red-50 hover:text-[#A43A3A] active:scale-90"
                              aria-label={`Delete ${gov.name}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-border bg-[#FFF8F5] p-3">
                <div className="min-w-[200px] flex-1">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-foreground/60">Add Governorate</label>
                  <input
                    value={newGov.name}
                    onChange={(e) => setNewGov({ ...newGov, name: e.target.value })}
                    placeholder="e.g. Cairo / القاهرة"
                    className="h-10 w-full rounded-md border border-border bg-white px-3 text-sm outline-none focus:border-[#C9184A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-foreground/60">Cost</label>
                  <input
                    type="number"
                    min={0}
                    value={newGov.cost}
                    onChange={(e) => setNewGov({ ...newGov, cost: Number(e.target.value) })}
                    className="h-10 w-28 rounded-md border border-border bg-white px-3 text-sm outline-none focus:border-[#C9184A]"
                  />
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addGovernorate} className="min-h-10">
                  <Plus size={15} /> Add
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              <SavedToast visible={saved} />
              <Button type="submit"><Save size={15} /> Save Delivery</Button>
            </div>
          </form>
        )}

        {/* PAYMENT */}
        {tab === "payment" && (
          <div className="grid gap-4 rounded-lg border border-border bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-foreground">Payment methods</h2>
              <p className="mt-1 text-sm text-foreground/60">Toggle which payment options customers see at checkout.</p>
            </div>
            <div className="grid gap-3">
              {(
                [
                  { id: "instapay" as const, title: "InstaPay", copy: "Fast Egyptian instant bank transfer" },
                  { id: "vodafone" as const, title: "Vodafone Cash", copy: "Pay by mobile wallet via Vodafone Cash" },
                ]
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPayment({ ...payment, [option.id]: !payment[option.id] })}
                  className={`flex items-center justify-between rounded-lg border p-4 text-left transition active:scale-[0.99] ${
                    payment[option.id] ? "border-[#C9184A]/40 bg-[#FFF0EC]/60" : "border-border bg-white"
                  }`}
                >
                  <div>
                    <p className="font-bold text-foreground">{option.title}</p>
                    <p className="text-xs text-foreground/55">{option.copy}</p>
                  </div>
                  <span
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      payment[option.id] ? "bg-[#2E7D57]" : "bg-[#E5DED9]"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                        payment[option.id] ? "left-[22px]" : "left-0.5"
                      }`}
                    />
                  </span>
                </button>
              ))}
            </div>
            <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
              <Field
                label="InstaPay Address / Handle"
                placeholder="e.g. lesouvenir@instapay"
                value={payment.instapayHandle ?? ""}
                onChange={(e) => setPayment({ ...payment, instapayHandle: e.target.value })}
              />
              <Field
                label="Vodafone Cash Number"
                placeholder="e.g. 01012345678"
                value={payment.vodafoneNumber ?? ""}
                onChange={(e) => setPayment({ ...payment, vodafoneNumber: e.target.value })}
              />
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              <SavedToast visible={saved} />
              <Button type="button" onClick={savePayment}><Save size={15} /> Save Payment</Button>
            </div>
          </div>
        )}

        {/* EMAIL & SMTP */}
        {tab === "mail" && (
          <div className="grid gap-6">
            <form onSubmit={saveMail} className="grid gap-5 rounded-lg border border-border bg-white p-5 shadow-sm sm:p-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-foreground">Email &amp; SMTP Configuration</h2>
                <p className="mt-1 text-sm text-foreground/60">
                  Configure the SMTP server, port, sender email, and where new order notifications are delivered.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Order Notifications Email (Receive Orders Here)"
                  type="email"
                  placeholder="orders@lesouvenir.store"
                  value={mail.notificationEmail}
                  onChange={(e) => setMail({ ...mail, notificationEmail: e.target.value })}
                />
                <Field
                  label="Sender Email (From Address)"
                  type="email"
                  placeholder="info@lesouvenir.store"
                  value={mail.fromAddress}
                  onChange={(e) => setMail({ ...mail, fromAddress: e.target.value })}
                />
                <Field
                  label="Sender Name"
                  placeholder="Le Souvenir"
                  value={mail.fromName}
                  onChange={(e) => setMail({ ...mail, fromName: e.target.value })}
                />
                <Field
                  label="SMTP Host"
                  placeholder="smtp.hostinger.com"
                  value={mail.host}
                  onChange={(e) => setMail({ ...mail, host: e.target.value })}
                />
                <Field
                  label="SMTP Port"
                  type="number"
                  min={1}
                  max={65535}
                  placeholder="465"
                  value={mail.port}
                  onChange={(e) => setMail({ ...mail, port: Number(e.target.value) })}
                />
                <label className="grid gap-1.5 text-sm font-semibold text-foreground">
                  <span>Encryption</span>
                  <select
                    value={mail.encryption}
                    onChange={(e) => setMail({ ...mail, encryption: e.target.value as "ssl" | "tls" | "none" })}
                    className="min-h-11 rounded-md border border-border bg-white px-3 text-sm font-normal outline-none transition focus:border-[#C9184A] focus:ring-2 focus:ring-[#C9184A]/15"
                  >
                    <option value="ssl">SSL / SMTPS (Port 465)</option>
                    <option value="tls">TLS / STARTTLS (Port 587)</option>
                    <option value="none">None</option>
                  </select>
                </label>
                <Field
                  label="SMTP Username"
                  placeholder="info@lesouvenir.store"
                  value={mail.username}
                  onChange={(e) => setMail({ ...mail, username: e.target.value })}
                />
                <Field
                  label={mail.hasPassword ? "SMTP Password (saved — leave blank to keep)" : "SMTP Password"}
                  type="password"
                  placeholder={mail.hasPassword ? "••••••••••••" : "Enter SMTP password"}
                  value={mail.password}
                  onChange={(e) => setMail({ ...mail, password: e.target.value })}
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
                <SavedToast visible={saved} />
                <Button type="submit"><Save size={15} /> Save Email Settings</Button>
              </div>
            </form>

            <div className="grid gap-4 rounded-lg border border-border bg-white p-5 shadow-sm sm:p-6">
              <div>
                <h3 className="font-display text-xl font-bold text-foreground">Test Email Delivery</h3>
                <p className="mt-1 text-xs text-foreground/60">
                  Save your settings above first, then send a test email to verify your SMTP host, port, and password work.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[220px] flex-1">
                  <Field
                    label="Test Recipient Email"
                    type="email"
                    placeholder="you@example.com"
                    value={testTo}
                    onChange={(e) => setTestTo(e.target.value)}
                  />
                </div>
                <Button type="button" variant="outline" onClick={sendTestEmail} disabled={testingEmail || !testTo.trim()} className="min-h-11">
                  <Send size={15} /> {testingEmail ? "Sending..." : "Send Test Email"}
                </Button>
              </div>
              {testResult && (
                <p className={`rounded-lg border p-3 text-xs font-semibold ${testResult.ok ? "border-[#2E7D57]/30 bg-[#E3F2E9] text-[#2E7D57]" : "border-red-200 bg-red-50 text-red-600"}`}>
                  {testResult.text}
                </p>
              )}
            </div>
          </div>
        )}

        {/* HOMEPAGE */}
        {tab === "homepage" && (
          <form onSubmit={saveHomepage} className="grid gap-4 rounded-lg border border-border bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-foreground">Homepage hero content</h2>
              <p className="mt-1 text-sm leading-6 text-foreground/60">
                Edit the hero headline and description. The hero image always stays the Le Souvenir logo and cannot be
                changed.
              </p>
            </div>
            <div className="grid gap-4">
              <Field
                label="Hero Title"
                placeholder="e.g. Scent the Moment"
                value={homepage.heading}
                onChange={(e) => setHomepage({ ...homepage, heading: e.target.value })}
              />
              <TextArea
                label="Hero Description"
                rows={3}
                placeholder="A short sentence under the headline..."
                value={homepage.description}
                onChange={(e) => setHomepage({ ...homepage, description: e.target.value })}
              />
              <div>
                <ImageUpload
                  label="Banner Image (optional, below the hero)"
                  value={homepage.bannerImage}
                  onChange={(dataUrl) => setHomepage({ ...homepage, bannerImage: dataUrl })}
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              <SavedToast visible={saved} />
              <Button type="submit"><Save size={15} /> Save Homepage</Button>
            </div>
          </form>
        )}

        {/* POLICIES */}
        {tab === "policies" && (
          <form onSubmit={savePolicies} className="grid gap-4 rounded-lg border border-border bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-foreground">Policies</h2>
              <p className="mt-1 text-sm text-foreground/60">Editable pages shown to customers at the bottom of the website.</p>
            </div>
            {(
              [
                { id: "privacy" as const, label: "Privacy Policy" },
                { id: "refund" as const, label: "Refund Policy" },
                { id: "shipping" as const, label: "Shipping Policy" },
                { id: "terms" as const, label: "Terms & Conditions" },
              ]
            ).map((policy) => (
              <div key={policy.id} className="grid gap-2">
                <TextArea
                  label={policy.label}
                  rows={5}
                  value={policies[policy.id]}
                  onChange={(e) => setPolicies({ ...policies, [policy.id]: e.target.value })}
                />
              </div>
            ))}
            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              <SavedToast visible={saved} />
              <Button type="submit"><Save size={15} /> Save Policies</Button>
            </div>
          </form>
        )}

        {/* DATA RESET */}
        {tab === "data" && (
          <div className="grid gap-5 rounded-lg border border-red-200 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-red-700">
                <AlertTriangle size={22} /> Reset Orders, Customers & Analytics
              </h2>
              <p className="mt-1 text-sm text-foreground/65">
                Clear all test/live operational data before going live or starting fresh, without touching any of your catalog or studio data.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-red-200 bg-red-50/70 p-4 text-xs text-red-900">
                <p className="font-bold uppercase tracking-wider text-red-700">Will Be Permanently Deleted</p>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  <li>All orders, order items, payments & revenue history</li>
                  <li>All customer accounts (non-admin users) & reviews</li>
                  <li>All payment proof screenshots on the server</li>
                  <li>All analytics (site visits, product views & coupon usage counts)</li>
                </ul>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
                <p className="font-bold uppercase tracking-wider text-emerald-700">Will Be Preserved 100%</p>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  <li>Your Admin account & login session</li>
                  <li>All products & uploaded product images</li>
                  <li>All categories, collections, scents & admin notes</li>
                  <li>All FAQs, coupons, shipping governorates & settings</li>
                </ul>
              </div>
            </div>

            <div className="grid gap-3 border-t border-border pt-4 sm:max-w-sm">
              <Field
                label='Type "RESET" to confirm'
                placeholder="RESET"
                value={resetInput}
                onChange={(e) => setResetInput(e.target.value)}
              />
              <Field
                label="Admin Password *"
                type="password"
                placeholder="Enter your admin password"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
              />
              <Button
                type="button"
                disabled={resetInput.trim() !== "RESET" || !resetPassword || resetting}
                onClick={() => setResetConfirmOpen(true)}
                className="bg-red-600 text-white hover:bg-red-700 disabled:opacity-45"
              >
                <Trash2 size={15} /> {resetting ? "Resetting..." : "Delete Orders, Customers & Analytics"}
              </Button>
            </div>

            {resetResult && (
              <div
                className={`rounded-lg border px-4 py-3 text-sm font-semibold ${
                  resetResult.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {resetResult.text}
              </div>
            )}
          </div>
        )}

        <ConfirmDialog
          open={resetConfirmOpen}
          title="Confirm Operational Data Reset"
          message="Are you sure you want to permanently delete all orders, payments, customer accounts, and analytics? Products, images, categories, scents, notes, and settings will remain untouched."
          confirmLabel="Yes, Delete Operational Data"
          onConfirm={async () => {
            setResetConfirmOpen(false);
            setResetting(true);
            setResetResult(null);
            try {
              const summary = await resetOperationalData(resetPassword);
              setResetInput("");
              setResetPassword("");
              setResetResult({
                ok: true,
                text: `Reset complete: removed ${summary.deleted_orders} order(s), ${summary.deleted_customers} customer(s), ${summary.deleted_visits} visit record(s), and ${summary.deleted_proof_files} proof file(s). Catalog, images, notes, and categories were preserved.`,
              });
            } catch (err) {
              setResetResult({
                ok: false,
                text: err instanceof Error && err.message ? err.message : "Unable to reset operational data.",
              });
            } finally {
              setResetting(false);
            }
          }}
          onCancel={() => setResetConfirmOpen(false)}
        />

        <p className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-foreground/45">
          <CheckCircle2 size={13} className="text-[#2F6F73]" /> Changes are saved to this store instantly.
        </p>
      </div>
    </>
  );
}
