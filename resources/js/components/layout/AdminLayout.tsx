import { useEffect, useState } from "react";
import { BarChart3, Gift, HelpCircle, LayoutDashboard, LayoutGrid, LogOut, Menu, NotebookPen, Package, Settings, ShoppingCart, Sparkles, Star, Tag, Users, X } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { useStore } from "../../context/StoreContext";
import { Button } from "../ui/Button";

const adminLinks = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/admin/products", label: "Products", icon: Package },
  { to: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { to: "/admin/customers", label: "Customers", icon: Users },
  { to: "/admin/collections", label: "Collections", icon: Gift },
  { to: "/admin/categories", label: "Categories", icon: LayoutGrid },
  { to: "/admin/scents", label: "Scents", icon: Sparkles },
  { to: "/admin/notes", label: "Notes", icon: NotebookPen },
  { to: "/admin/reviews", label: "Reviews", icon: Star },
  { to: "/admin/faq", label: "FAQ", icon: HelpCircle },
  { to: "/admin/discounts", label: "Discounts", icon: Tag },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

function AdminSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { adminLogout } = useStore();

  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 px-3 py-1.5">
        <p className="font-display text-2xl font-bold">Le Souvenir</p>
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/45">Admin studio</p>
      </div>
      <nav className="grid gap-0.5" aria-label="Admin navigation">
        {adminLinks.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/admin"}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold transition active:scale-[0.98] ${isActive ? "bg-[#C9184A] text-white" : "text-white/66 hover:bg-white/10 hover:text-white"}`
              }
            >
              <Icon size={17} /> {link.label}
            </NavLink>
          );
        })}
      </nav>
      <div className="mt-auto pt-4">
        <Button variant="ghost" className="w-full justify-start text-white hover:bg-white/10" onClick={adminLogout}>
          <LogOut size={17} /> Logout
        </Button>
      </div>
    </div>
  );
}

const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 دقيقة بدون نشاط

export function AdminLayout() {
  const { isAdmin, sessionReady, adminLogout } = useStore();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    // لا نعيد التوجيه قبل اكتمال استعادة الجلسة (حتى لا يُطرد أدمن صالح عند تحديث الصفحة)
    if (!sessionReady) return;
    if (!isAdmin) {
      navigate("/admin/login", { replace: true });
    }
  }, [isAdmin, sessionReady, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    let timer: number | undefined;
    const resetTimer = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        adminLogout();
        navigate("/admin/login", { replace: true });
      }, ADMIN_IDLE_TIMEOUT_MS);
    };

    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "scroll", "touchstart"];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [isAdmin, adminLogout, navigate]);

  if (!sessionReady || !isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#F7F4F1] text-foreground">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-border bg-[#1A0A0E] px-4 py-3 text-white lg:hidden">
        <p className="font-display text-xl font-bold">Le Souvenir <span className="ml-1 text-xs font-bold uppercase tracking-[0.22em] text-white/45">Admin</span></p>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open admin navigation"
          className="grid h-10 w-10 place-items-center rounded-lg bg-white/10 text-white transition hover:bg-white/20 active:scale-95"
        >
          <Menu size={20} />
        </button>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Close navigation"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-[60] bg-[#1A0A0E]/60 lg:hidden"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="no-scrollbar fixed inset-y-0 left-0 z-[70] w-72 overflow-y-auto bg-[#1A0A0E] p-4 text-white shadow-2xl lg:hidden"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white/70 transition hover:bg-white/20"
              >
                <X size={17} />
              </button>
              <AdminSidebar onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>      {/* Sidebar + content */}
      <div className="lg:grid lg:grid-cols-[280px_1fr]">
        <aside className="no-scrollbar hidden border-r border-border bg-[#1A0A0E] p-4 text-white lg:sticky lg:top-0 lg:block lg:h-screen lg:min-h-screen lg:overflow-y-auto">
          <AdminSidebar />
        </aside>
        <main className="min-w-0 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
