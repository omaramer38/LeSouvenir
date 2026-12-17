import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { motion } from "motion/react";
import { apiRecordVisit } from "../../api/endpoints";
import { useStore } from "../../context/StoreContext";
import { CartDrawer } from "./CartDrawer";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";

function getOrCreateVisitorId(): string {
  const key = "ls_visitor_id";
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `v-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(key, created);
    return created;
  } catch {
    return "";
  }
}

export function StorefrontLayout() {
  const location = useLocation();
  const { isAdmin, sessionReady } = useStore();

  useEffect(() => {
    if (!sessionReady || isAdmin) return;
    const visitorId = getOrCreateVisitorId();
    apiRecordVisit(visitorId, location.pathname).catch(() => {});
  }, [location.pathname, isAdmin, sessionReady]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <CartDrawer />
      <main>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        >
          <Outlet />
        </motion.div>
      </main>
      <Footer />
    </div>
  );
}
