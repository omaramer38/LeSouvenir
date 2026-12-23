import { useEffect, useState } from "react";
import { Heart, Menu, Search, ShoppingBag, X } from "lucide-react";
import { Link, NavLink } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { useStore } from "../../context/StoreContext";
import { AuthButtons } from "../auth/AuthButtons";
import { AuthModal } from "../auth/AuthModal";

const links = [
  { to: "/shop", label: "Shop" },
  { to: "/collections", label: "Collections" },
  { to: "/about", label: "About" },
  { to: "/faq", label: "FAQ" },
  { to: "/contact", label: "Contact" },
];

export function Navbar() {
  const { cart, wishlist, setCartOpen, openAuthModal, currentUser } = useStore();
  const [open, setOpen] = useState(false);
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);

  // Lock background scroll when mobile menu is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-[#FFF8F5]/92 backdrop-blur-xl">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 md:px-10">
          <Link to="/" className="font-display text-2xl font-bold tracking-wide text-foreground" aria-label="Le Souvenir home">
            Le Souvenir
          </Link>

          <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary navigation">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `text-sm font-semibold transition hover:text-[#C9184A] ${isActive ? "text-[#C9184A]" : "text-foreground/70"}`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 md:gap-3">
            {/* Account Sign In / Create Account Buttons (Desktop) */}
            <div className="hidden md:flex items-center gap-3">
              <AuthButtons />
              <div className="h-4 w-px bg-border/80" />
            </div>

            <Link
              to="/shop"
              className="grid h-11 w-11 place-items-center rounded-xl text-foreground/70 hover:bg-[#FFF0EC] hover:text-[#C9184A] transition active:scale-95"
              aria-label="Search products"
            >
              <Search size={20} />
            </Link>

            <Link
              to="/wishlist"
              className="relative grid h-11 w-11 place-items-center rounded-xl text-foreground/70 hover:bg-[#FFF0EC] hover:text-[#C9184A] transition active:scale-95"
              aria-label="Wishlist"
            >
              <Heart size={20} />
              {wishlist.length > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-[#C9184A] ring-2 ring-white" />}
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative grid h-11 w-11 place-items-center rounded-xl text-foreground/70 hover:bg-[#FFF0EC] hover:text-[#C9184A] transition active:scale-95"
              aria-label="Open cart"
            >
              <ShoppingBag size={20} />
              {itemCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#C9184A] px-1 text-[11px] font-bold text-white shadow-sm ring-2 ring-white">
                  {itemCount}
                </span>
              )}
            </button>

            {/* Mobile Menu Toggle Button */}
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="grid h-11 w-11 place-items-center rounded-xl lg:hidden text-foreground hover:bg-[#FFF0EC] transition active:scale-95"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
            >
              <motion.div animate={{ rotate: open ? 90 : 0 }} transition={{ duration: 0.2 }}>
                {open ? <X size={22} /> : <Menu size={22} />}
              </motion.div>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Animated Drawer (rendered outside <header> so backdrop-blur doesn't clip/blur it) */}
      <AnimatePresence>
        {open && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 top-[72px] z-[60] bg-[#1A0A0E]/30 backdrop-blur-xs lg:hidden"
            />

            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="fixed inset-x-0 top-[72px] z-[70] max-h-[calc(100vh-72px)] overflow-y-auto border-b border-border bg-[#FFF8F5] px-5 py-6 shadow-xl lg:hidden"
            >
              <nav className="grid gap-2" aria-label="Mobile navigation">
                {links.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center min-h-[44px] rounded-xl px-4 py-3 text-base font-semibold transition ${
                        isActive
                          ? "bg-[#C9184A] text-white shadow-sm"
                          : "text-foreground hover:bg-[#FFF0EC] hover:text-[#C9184A]"
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                ))}

                <div className="my-2 border-t border-border/60" />

                {!currentUser ? (
                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        openAuthModal("login");
                      }}
                      className="w-full min-h-[44px] rounded-xl px-4 py-3 text-left text-base font-semibold text-foreground hover:bg-[#FFF0EC]"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        openAuthModal("register");
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-[#FFF0EC] px-4 py-3 text-left text-base font-bold text-[#C9184A] border border-[#C9184A]/20"
                    >
                      Create Account
                    </button>
                  </div>
                ) : (
                  <Link
                    to="/profile"
                    onClick={() => setOpen(false)}
                    className="flex items-center min-h-[44px] rounded-xl px-4 py-3 text-base font-semibold text-foreground hover:bg-[#FFF0EC]"
                  >
                    My Profile ({currentUser.firstName})
                  </Link>
                )}
                <Link
                  to="/wishlist"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between min-h-[44px] rounded-xl px-4 py-3 text-base font-semibold text-foreground hover:bg-[#FFF0EC]"
                >
                  <span>Wishlist</span>
                  <span className="rounded-full bg-[#FFF0EC] px-2.5 py-0.5 text-xs font-bold text-[#C9184A]">
                    {wishlist.length}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setCartOpen(true);
                  }}
                  className="flex items-center justify-between min-h-[44px] rounded-xl px-4 py-3 text-left text-base font-semibold text-foreground hover:bg-[#FFF0EC]"
                >
                  <span>Shopping Cart</span>
                  <span className="rounded-full bg-[#C9184A] px-2.5 py-0.5 text-xs font-bold text-white">
                    {itemCount}
                  </span>
                </button>
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Global Auth Modal */}
      <AuthModal />
    </>
  );
}
