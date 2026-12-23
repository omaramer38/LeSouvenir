import { useStore } from "../../context/StoreContext";
import type { Order } from "../../types";
import { formatCurrency, formatDate, paymentMethodLabel } from "../../utils/format";

function StoreLogo() {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-[#C9184A] font-display text-lg font-bold text-white">
        LS
      </div>
      <div>
        <p className="font-display text-2xl font-bold leading-none text-[#1A0A0E]">Le Souvenir</p>
        <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.24em] text-[#C9184A]">Scented moments</p>
      </div>
    </div>
  );
}

export function Invoice({ order }: { order: Order }) {
  const { settings } = useStore();
  const subtotal = (order.orderedItems ?? []).reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const discount = order.discount ?? 0;
  const shipping = Math.max(0, order.total - (subtotal - discount));

  return (
    <div className="invoice-print-area rounded-xl border border-border bg-white p-6 shadow-sm sm:p-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <StoreLogo />
        <div className="text-right">
          <p className="font-display text-2xl font-bold text-foreground">Invoice</p>
          <p className="mt-1 text-sm font-bold text-[#C9184A]">{order.id}</p>
          <p className="text-xs text-foreground/55">{formatDate(order.date)}</p>
        </div>
      </div>

      {/* Customer */}
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-foreground/50">Billed to</p>
          <p className="mt-2 font-display text-xl font-bold text-foreground">{order.customer}</p>
          <div className="mt-2 grid gap-1 text-sm text-foreground/70">
            <p>Phone: {order.phone || "—"}</p>
            <p>Second phone: {order.secondaryPhone || "—"}</p>
            <p>
              {[order.streetAddress, order.district, order.city, order.governorate].filter(Boolean).join(", ") || "—"}
            </p>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-foreground/50">Payment</p>
          <p className="mt-2 text-sm font-bold text-foreground">{paymentMethodLabel(order.paymentMethod)}</p>
          <p className="mt-1 text-xs text-foreground/55">Order status: {order.status}</p>
        </div>
      </div>

      {/* Items */}
      <table className="mt-8 w-full text-left text-sm">
        <thead>
          <tr className="border-b border-border text-xs uppercase tracking-[0.16em] text-foreground/50">
            <th className="pb-3">Product</th>
            <th className="pb-3">Scent</th>
            <th className="pb-3 text-center">Qty</th>
            <th className="pb-3 text-right">Price</th>
            <th className="pb-3 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {(order.orderedItems ?? []).map((item, index) => (
            <tr key={index}>
              <td className="py-3">
                <p className="font-semibold text-foreground">{item.productName}</p>
                {item.customerNote && (
                  <p className="mt-0.5 text-xs text-foreground/65">Note: {item.customerNote}</p>
                )}
              </td>
              <td className="py-3 text-foreground/65">{item.selectedScent || "—"}</td>
              <td className="py-3 text-center">{item.quantity}</td>
              <td className="py-3 text-right">{formatCurrency(item.unitPrice)}</td>
              <td className="py-3 text-right font-semibold">{formatCurrency(item.unitPrice * item.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="mt-6 flex justify-end">
        <div className="w-full max-w-xs space-y-2 text-sm">
          <div className="flex justify-between text-foreground/70">
            <span>Subtotal</span>
            <span className="font-semibold">{formatCurrency(subtotal)}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-[#2E7D57]">
              <span>Discount</span>
              <span className="font-semibold">-{formatCurrency(discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-foreground/70">
            <span>Shipping</span>
            <span className="font-semibold">{shipping > 0 ? formatCurrency(shipping) : "Free"}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 font-display text-lg font-bold text-foreground">
            <span>Total</span>
            <span className="text-[#C9184A]">{formatCurrency(order.total)}</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-10 border-t border-border pt-5 text-center text-xs text-foreground/50">
        <p>Thank you for choosing Le Souvenir — every piece is hand-packed with care.</p>
        <p className="mt-1">Phone / WhatsApp: {settings.contact.phone}</p>
      </div>
    </div>
  );
}
