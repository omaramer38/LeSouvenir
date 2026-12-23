import { Link } from "react-router";
import { MessageSquareText, Sparkles, Trash2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { formatCurrency } from "../utils/format";
import { Button } from "../components/ui/Button";

export function Cart() {
  const { cart, cartTotal, updateCartQuantity, removeFromCart } = useStore();

  return (
    <section className="mx-auto max-w-5xl px-6 py-16 md:px-10">
      <h1 className="font-display text-4xl sm:text-5xl font-bold text-foreground">Shopping Cart</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-4">
          {cart.length === 0 && (
            <div className="rounded-2xl border border-border bg-card p-10 text-center">
              <p className="text-lg font-medium text-foreground/70">Your cart is waiting for a scent story.</p>
              <Link to="/shop" className="mt-4 inline-flex">
                <Button>Browse Fragrance Catalog</Button>
              </Link>
            </div>
          )}
          {cart.map((item, idx) => {
            const itemKey = `${item.product.id}-${item.selectedScent || "default"}-${item.note || ""}-${idx}`;
            return (
              <article
                key={itemKey}
                className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-[110px_1fr_auto] items-center shadow-sm"
              >
                <img
                  src={item.product.image}
                  alt={item.product.name}
                  className="h-28 w-full rounded-xl object-cover"
                />
                <div className="space-y-1">
                  <h2 className="font-display text-2xl font-bold text-foreground">{item.product.name}</h2>
                  {item.selectedScent ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0EC] px-3 py-1 text-xs font-bold text-[#C9184A] border border-[#C9184A]/20">
                      <Sparkles size={12} />
                      <span>Scent: {item.selectedScent}</span>
                    </div>
                  ) : (
                    <p className="text-sm text-foreground/60">{item.product.subtitle}</p>
                  )}
                  {item.note && (
                    <p className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-border bg-[#FFF8F5] px-3 py-1.5 text-xs text-foreground/85">
                      <MessageSquareText size={13} className="mt-0.5 shrink-0 text-[#C9184A]" />
                      <span className="break-words"><strong className="text-foreground">Note:</strong> {item.note}</span>
                    </p>
                  )}
                  <p className="text-sm font-semibold text-foreground/75 pt-1">
                    {formatCurrency(item.product.price)} each
                  </p>
                  <div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product.id, item.selectedScent, item.note)}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#C9184A] hover:underline"
                    >
                      <Trash2 size={13} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:items-end gap-2">
                  <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground/60">
                    Quantity
                    <input
                      type="number"
                      min={1}
                      max={item.product.stockQuantity ?? undefined}
                      value={item.quantity}
                      onChange={(event) => {
                        const raw = Number(event.target.value);
                        if (!Number.isFinite(raw)) return;
                        const max = item.product.stockQuantity ?? Infinity;
                        updateCartQuantity(item.product.id, Math.min(max, Math.max(1, raw)), item.selectedScent, item.note);
                      }}
                      className="h-10 w-24 rounded-xl border border-border bg-white px-3 font-bold text-foreground text-center focus:border-[#C9184A] focus:outline-none"
                    />
                  </label>
                  <p className="font-display text-lg font-bold text-[#C9184A]">
                    {formatCurrency(item.product.price * item.quantity)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>

        <aside className="h-fit rounded-2xl border border-border bg-card p-6 shadow-sm lg:sticky lg:top-24">
          <h2 className="font-display text-2xl font-bold text-foreground border-b border-border pb-4">
            Order Summary
          </h2>
          <div className="mt-5 space-y-3 font-bold text-foreground">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="text-[#C9184A]">{formatCurrency(cartTotal)}</span>
            </div>
          </div>
          <p className="mt-3 text-xs text-foreground/60 leading-5">
            Taxes and shipping fees calculated during checkout step.
          </p>
          <Link to="/checkout" className="mt-6 block">
            <Button size="lg" className="w-full justify-center" disabled={cart.length === 0}>
              Proceed to Checkout
            </Button>
          </Link>
        </aside>
      </div>
    </section>
  );
}
