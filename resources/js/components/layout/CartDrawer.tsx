import { useEffect } from "react";
import { MessageSquareText, Minus, Plus, ShoppingBag, Sparkles, X } from "lucide-react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { useStore } from "../../context/StoreContext";
import { formatCurrency } from "../../utils/format";
import { Button } from "../ui/Button";

export function CartDrawer() {
  const { cart, cartOpen, setCartOpen, updateCartQuantity, removeFromCart, cartTotal } = useStore();

  // Scroll locking when drawer is open
  useEffect(() => {
    if (cartOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [cartOpen]);

  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#1A0A0E]/40 backdrop-blur-xs"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart overlay"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 260 }}
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-[#FFF8F5] shadow-2xl"
            aria-label="Shopping cart drawer"
          >
            <div className="flex items-center justify-between border-b border-border p-5">
              <div className="flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#C9184A]/10 text-[#C9184A]">
                  <ShoppingBag size={20} />
                </div>
                <h2 className="font-display text-2xl font-bold text-foreground">Your Cart</h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="grid h-10 w-10 place-items-center rounded-xl transition hover:bg-[#FFF0EC] text-foreground/70"
                aria-label="Close cart"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cart.length === 0 ? (
                <div className="grid h-full place-items-center text-center p-6">
                  <div>
                    <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-[#FFF0EC] text-[#C9184A]">
                      <ShoppingBag size={32} />
                    </div>
                    <p className="font-display text-xl font-bold text-foreground">Your cart is waiting</p>
                    <p className="mt-1 text-sm text-foreground/60">Explore our artisanal scents & wax melts</p>
                    <Link
                      to="/shop"
                      onClick={() => setCartOpen(false)}
                      className="mt-5 inline-flex"
                    >
                      <Button size="sm">Browse Products</Button>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3.5">
                  {cart.map((item, idx) => {
                    const itemKey = `${item.product.id}-${item.selectedScent || "default"}-${item.note || ""}-${idx}`;
                    return (
                      <article
                        key={itemKey}
                        className="grid grid-cols-[84px_1fr] gap-4 rounded-2xl border border-border bg-white p-3.5 shadow-sm"
                      >
                        <img
                          src={item.product.image}
                          alt={item.product.name}
                          className="h-24 w-full rounded-xl object-cover"
                        />
                        <div className="min-w-0 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-start gap-2">
                              <h3 className="font-bold text-foreground truncate text-base">{item.product.name}</h3>
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.product.id, item.selectedScent, item.note)}
                                className="h-7 w-7 grid place-items-center rounded-lg text-foreground/45 hover:bg-red-50 hover:text-[#C9184A] transition shrink-0"
                                aria-label={`Remove ${item.product.name}`}
                              >
                                <X size={16} />
                              </button>
                            </div>

                            {item.selectedScent ? (
                              <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#C9184A] bg-[#FFF0EC] px-2 py-0.5 rounded-md border border-[#C9184A]/15">
                                <Sparkles size={11} />
                                <span>Scent: {item.selectedScent}</span>
                              </p>
                            ) : (
                              <p className="text-xs text-foreground/55">{item.product.subtitle}</p>
                            )}
                            {item.note && (
                              <p className="mt-1.5 flex items-start gap-1 rounded-md border border-border bg-[#FFF8F5] px-2 py-1 text-[11px] leading-snug text-foreground/80">
                                <MessageSquareText size={11} className="mt-0.5 shrink-0 text-[#C9184A]" />
                                <span className="break-words">{item.note}</span>
                              </p>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            <span className="text-sm font-bold text-foreground">
                              {formatCurrency(item.product.price)}
                            </span>
                            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-[#FFF8F5] p-0.5">
                              <button
                                type="button"
                                className="grid h-7 w-7 place-items-center rounded-md hover:bg-white text-foreground/70 transition"
                                onClick={() => updateCartQuantity(item.product.id, item.quantity - 1, item.selectedScent, item.note)}
                                aria-label="Decrease quantity"
                              >
                                <Minus size={13} />
                              </button>
                              <span className="w-6 text-center text-xs font-bold text-foreground">{item.quantity}</span>
                              <button
                                type="button"
                                className="grid h-7 w-7 place-items-center rounded-md hover:bg-white text-foreground/70 transition disabled:opacity-35"
                                onClick={() => updateCartQuantity(item.product.id, item.quantity + 1, item.selectedScent, item.note)}
                                disabled={
                                  item.product.stockQuantity !== null &&
                                  item.product.stockQuantity !== undefined &&
                                  item.quantity >= item.product.stockQuantity
                                }
                                aria-label="Increase quantity"
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="border-t border-border p-5 bg-white space-y-3">
              <div className="flex items-center justify-between font-bold text-foreground text-lg">
                <span>Subtotal</span>
                <span className="text-[#C9184A]">{formatCurrency(cartTotal)}</span>
              </div>
              <Link to="/checkout" onClick={() => setCartOpen(false)} className="block">
                <Button className="w-full justify-center" size="lg" disabled={cart.length === 0}>
                  Checkout
                </Button>
              </Link>
              <Link
                to="/cart"
                onClick={() => setCartOpen(false)}
                className="block text-center text-xs font-bold text-[#C9184A] hover:underline pt-1"
              >
                View Full Cart
              </Link>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
