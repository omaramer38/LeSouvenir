import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, LogOut, Package, Save, UserRound } from "lucide-react";
import { Link } from "react-router";
import { useStore } from "../context/StoreContext";
import { formatCurrency, formatDate } from "../utils/format";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { OrderStatusBadge } from "../components/admin/StatusBadge";

export function Profile() {
  const { currentUser, sessionReady, myOrders, updateCustomerProfile, logoutCustomer, openAuthModal } = useStore();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (currentUser) {
      setName(`${currentUser.firstName} ${currentUser.lastName}`.trim());
      setPhone(currentUser.phone ?? "");
      setEmail(currentUser.email);
    }
  }, [currentUser]);

  if (!sessionReady) {
    return (
      <section className="mx-auto max-w-4xl px-6 py-20 text-center text-sm font-semibold text-foreground/60">
        Loading your profile...
      </section>
    );
  }

  if (!currentUser) {
    return (
      <section className="mx-auto max-w-xl px-6 py-20 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#FFF0EC] text-[#C9184A]">
          <UserRound size={30} />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold text-foreground">Sign in to view your profile</h1>
        <p className="mt-2 text-sm text-foreground/60">
          Track your orders, manage your contact details, and access your saved wishlist.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={() => openAuthModal("login")}>Sign In</Button>
          <Button variant="outline" onClick={() => openAuthModal("register")}>Create Account</Button>
        </div>
      </section>
    );
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaved(false);
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    setSaving(true);
    try {
      await updateCustomerProfile({
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 md:px-10 md:py-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl font-bold text-foreground sm:text-5xl">My Profile</h1>
        <Button variant="outline" size="sm" onClick={logoutCustomer}>
          <LogOut size={15} /> Sign Out
        </Button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[360px_1fr]">
        <aside className="h-fit rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center gap-3 border-b border-border pb-4">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-[#FFF0EC] text-[#C9184A]">
              <UserRound size={22} />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-xl font-bold text-foreground">
                {currentUser.firstName} {currentUser.lastName}
              </h2>
              <p className="truncate text-xs text-foreground/60">{currentUser.email}</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="mt-5 grid gap-4">
            <Field label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
            <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Field label="Phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01012345678" />
            {error && <p className="text-xs font-semibold text-[#A43A3A]">{error}</p>}
            {saved && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#2E7D57]">
                <CheckCircle2 size={14} /> Profile updated
              </p>
            )}
            <Button type="submit" size="sm" disabled={saving} className="w-full justify-center">
              <Save size={15} /> {saving ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </aside>

        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-foreground">Order History ({myOrders.length})</h2>
          {myOrders.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-10 text-center">
              <p className="text-sm text-foreground/60">You haven&apos;t placed any orders yet.</p>
              <Link to="/shop" className="mt-4 inline-flex">
                <Button size="sm">Start Shopping</Button>
              </Link>
            </div>
          ) : (
            <div className="grid gap-4">
              {myOrders.map((order) => (
                <article key={order.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#2F6F73]/10 text-[#2F6F73]">
                        <Package size={20} />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-foreground">{order.id}</h3>
                          <OrderStatusBadge status={order.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-foreground/60">
                          {formatDate(order.date)} · {order.items} item{order.items === 1 ? "" : "s"}
                        </p>
                      </div>
                    </div>
                    <span className="font-display text-lg font-bold text-[#C9184A]">{formatCurrency(order.total)}</span>
                  </div>
                  {(order.orderedItems ?? []).length > 0 && (
                    <div className="mt-4 grid gap-2 border-t border-border/60 pt-3">
                      {(order.orderedItems ?? []).map((item, idx) => (
                        <div key={idx} className="rounded-xl bg-[#FFF8F5] px-3 py-2 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">
                              {item.productName}
                              {item.selectedScent ? (
                                <span className="ml-1.5 text-[#C9184A]">· {item.selectedScent}</span>
                              ) : null}
                              <span className="ml-1 text-foreground/50">×{item.quantity}</span>
                            </span>
                            <span className="font-semibold text-foreground/75">
                              {formatCurrency(item.unitPrice * item.quantity)}
                            </span>
                          </div>
                          {item.customerNote && (
                            <p className="mt-1 text-[11px] text-foreground/70">Note: {item.customerNote}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
