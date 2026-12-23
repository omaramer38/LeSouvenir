import { useMemo, useState } from "react";
import { ArrowLeft, Camera, Eye, MessageSquareText, Printer, ReceiptText, Trash2, X } from "lucide-react";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminSearch } from "../../components/admin/AdminSearch";
import { AdminTable, AdminTd, AdminTh, AdminTHead } from "../../components/admin/AdminTable";
import { OrderStatusBadge, orderStatuses } from "../../components/admin/StatusBadge";
import { Invoice } from "../../components/admin/Invoice";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useStore } from "../../context/StoreContext";
import { apiAdminPaymentProof } from "../../api/endpoints";
import type { Order } from "../../types";
import { formatCurrency, formatDate, paymentMethodLabel } from "../../utils/format";

export function AdminOrders() {
  const { orders, updateOrderStatus, deleteOrderProof, bulkDeleteOrderProofs, cleanupOldOrderProofs } = useStore();
  const [query, setQuery] = useState("");
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"details" | "invoice">("details");
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [cleanupDays, setCleanupDays] = useState(30);
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  // Derive the viewing order from live state so status changes stay in sync.
  const viewing = orders.find((order) => order.id === viewingId) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((order) =>
      [order.id, order.customer, order.email ?? "", order.city ?? "", order.governorate ?? ""].some((field) =>
        field.toLowerCase().includes(q),
      ),
    );
  }, [orders, query]);

  const ordersWithProof = useMemo(
    () => filtered.filter((order) => Boolean(order.paymentScreenshot && order.paymentId)),
    [filtered],
  );

  const selectedWithProof = useMemo(
    () => selectedIds.filter((id) => ordersWithProof.some((o) => o.id === id)),
    [selectedIds, ordersWithProof],
  );

  const allProofsSelected = ordersWithProof.length > 0 && selectedWithProof.length === ordersWithProof.length;

  const toggleSelect = (orderId: string) => {
    setSelectedIds((prev) => (prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]));
  };

  const toggleSelectAllProofs = () => {
    if (allProofsSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(ordersWithProof.map((o) => o.id));
    }
  };

  const handleDeleteSingleProof = async (orderId: string) => {
    if (!window.confirm(`Delete payment screenshot for order ${orderId} from server?`)) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      await deleteOrderProof(orderId);
      setSelectedIds((prev) => prev.filter((id) => id !== orderId));
      setFeedback(`Deleted payment screenshot for ${orderId}.`);
    } catch {
      setFeedback("Unable to delete payment screenshot.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleBulkDeleteProofs = async () => {
    if (selectedWithProof.length === 0) return;
    if (!window.confirm(`Delete ${selectedWithProof.length} payment screenshot(s) from server permanently?`)) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const count = await bulkDeleteOrderProofs(selectedWithProof);
      setSelectedIds([]);
      setFeedback(`Deleted ${count} payment screenshot(s) from server.`);
    } catch {
      setFeedback("Unable to delete selected payment screenshots.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleCleanupOldProofs = async () => {
    const days = Math.max(0, Math.min(3650, Number(cleanupDays) || 0));
    const msg =
      days === 0
        ? "Delete ALL payment screenshots and orphan proof files from server permanently?"
        : `Delete all payment screenshots older than ${days} day(s) from server permanently?`;
    if (!window.confirm(msg)) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await cleanupOldOrderProofs(days);
      setSelectedIds([]);
      setFeedback(
        `Cleaned up ${res.total_deleted} file(s) (${res.deleted_db_proofs} order proof(s), ${res.deleted_orphan_files} orphan file(s)).`,
      );
    } catch {
      setFeedback("Unable to clean up old payment screenshots.");
    } finally {
      setBusyAction(false);
    }
  };

  const openDetails = (order: Order) => {
    setViewingId(order.id);
    setViewMode("details");
  };

  /**
   * عرض إثبات الدفع: مسار تخزين خاص لا يُعرض مباشرة — يُبث عبر endpoint أدمن محمي
   * (Blob + Authorization header) ثم يُحوَّل إلى Object URL للمعاينة.
   */
  const closeScreenshotPreview = () => {
    setScreenshotPreview((current) => {
      if (current && current.startsWith("blob:")) {
        URL.revokeObjectURL(current);
      }
      return null;
    });
  };

  const openScreenshot = async (order: Order) => {
    if (!order.paymentScreenshot) return;
    if (order.paymentScreenshot.startsWith("data:")) {
      closeScreenshotPreview();
      setScreenshotPreview(order.paymentScreenshot);
      return;
    }
    if (!order.paymentId) return;
    try {
      const blob = await apiAdminPaymentProof(order.paymentId);
      const nextUrl = URL.createObjectURL(blob);
      setScreenshotPreview((current) => {
        if (current && current.startsWith("blob:")) {
          URL.revokeObjectURL(current);
        }
        return nextUrl;
      });
    } catch {
      closeScreenshotPreview();
      setFeedback("Unable to load payment screenshot.");
    }
  };

  return (
    <>
      <AdminHeader title="Orders" copy="Track every order from pending to delivered, update statuses, and print invoices." />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[240px] flex-1">
          <AdminSearch value={query} onChange={setQuery} placeholder="Search by order ID or customer..." />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selectedWithProof.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              disabled={busyAction}
              onClick={handleBulkDeleteProofs}
              className="border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
            >
              <Trash2 size={14} /> Delete Selected Proofs ({selectedWithProof.length})
            </Button>
          )}
          <div className="flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-1.5 text-xs">
            <span className="font-semibold text-foreground/75">Delete proofs older than</span>
            <input
              type="number"
              min={0}
              max={3650}
              value={cleanupDays}
              onChange={(e) => setCleanupDays(Number(e.target.value))}
              className="h-7 w-16 rounded border border-border px-2 text-center font-bold text-foreground outline-none focus:border-[#C9184A]"
              aria-label="Days before deleting payment proofs"
            />
            <span className="text-foreground/60">days</span>
            <Button size="sm" variant="outline" disabled={busyAction} onClick={handleCleanupOldProofs}>
              <Trash2 size={13} /> Clean Up
            </Button>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-[#C9184A]/20 bg-[#FFF8F5] px-4 py-2.5 text-xs font-semibold text-foreground">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-foreground/50 hover:text-foreground">
            <X size={14} />
          </button>
        </div>
      )}

      <AdminTable minWidth={1020}>
        <AdminTHead>
          <AdminTh className="w-10">
            <input
              type="checkbox"
              checked={allProofsSelected}
              disabled={ordersWithProof.length === 0}
              onChange={toggleSelectAllProofs}
              title="Select all orders with payment screenshots"
              aria-label="Select all orders with payment screenshots"
              className="h-4 w-4 rounded border-border accent-[#C9184A]"
            />
          </AdminTh>
          <AdminTh>Order ID</AdminTh>
          <AdminTh>Customer</AdminTh>
          <AdminTh>Date</AdminTh>
          <AdminTh>Order Details</AdminTh>
          <AdminTh>Total</AdminTh>
          <AdminTh>Payment</AdminTh>
          <AdminTh>Status</AdminTh>
          <AdminTh className="text-right">Actions</AdminTh>
        </AdminTHead>
        <tbody className="divide-y divide-border">
          {filtered.map((order) => (
            <tr key={order.id} className="transition hover:bg-[#FFF8F5]/60">
              <AdminTd>
                {order.paymentScreenshot && order.paymentId ? (
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(order.id)}
                    onChange={() => toggleSelect(order.id)}
                    aria-label={`Select proof for ${order.id}`}
                    className="h-4 w-4 rounded border-border accent-[#C9184A]"
                  />
                ) : null}
              </AdminTd>
              <AdminTd className="font-bold text-foreground">{order.id}</AdminTd>
              <AdminTd className="font-semibold">
                {order.customer}
                <p className="text-xs font-normal text-foreground/50">{order.phone || ""}</p>
              </AdminTd>
              <AdminTd className="text-foreground/70">{formatDate(order.date)}</AdminTd>
              <AdminTd className="max-w-[260px]">
                {(order.orderedItems ?? []).slice(0, 3).map((item, index) => (
                  <div key={index} className="mb-1 last:mb-0">
                    <p className="truncate text-xs">
                      <span className="font-semibold text-foreground">{item.productName}</span>
                      {item.selectedScent && (
                        <span className="ml-1 text-[#C9184A]">· {item.selectedScent}</span>
                      )}
                      <span className="text-foreground/45"> ×{item.quantity}</span>
                    </p>
                    {item.customerNote && (
                      <p
                        title={item.customerNote}
                        className="mt-0.5 truncate pl-2 text-[11px] text-foreground/65 italic"
                      >
                        Note: {item.customerNote}
                      </p>
                    )}
                  </div>
                ))}
                {(order.orderedItems ?? []).length > 3 && (
                  <p className="text-xs text-foreground/45">+{(order.orderedItems ?? []).length - 3} more</p>
                )}
                {order.notes && (
                  <p
                    title={order.notes}
                    className="mt-1 flex items-center gap-1 truncate rounded bg-[#FFF0EC] px-1.5 py-0.5 text-[11px] font-semibold text-[#C9184A]"
                  >
                    <MessageSquareText size={11} className="shrink-0" />
                    <span className="truncate">{order.notes}</span>
                  </p>
                )}
              </AdminTd>
              <AdminTd className="font-bold text-[#C9184A]">{formatCurrency(order.total)}</AdminTd>
              <AdminTd className="text-foreground/70">
                <span className="flex items-center gap-1.5">
                  {paymentMethodLabel(order.paymentMethod)}
                  {order.paymentScreenshot && (
                    <span
                      title="Payment screenshot attached"
                      className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#FFF0EC] text-[#C9184A]"
                    >
                      <Camera size={11} />
                    </span>
                  )}
                </span>
              </AdminTd>
              <AdminTd>
                <select
                  value={order.status}
                  onChange={(event) => updateOrderStatus(order.id, event.target.value as Order["status"])}
                  className="h-9 rounded-lg border border-border bg-white px-2 text-xs font-semibold text-foreground outline-none transition focus:border-[#C9184A]"
                >
                  {orderStatuses.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </AdminTd>
              <AdminTd>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openDetails(order)}
                    className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-[#C9184A]/40 hover:bg-[#FFF0EC] hover:text-[#C9184A] active:scale-90"
                    aria-label={`View ${order.id}`}
                  >
                    <Eye size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewingId(order.id);
                      setViewMode("invoice");
                    }}
                    className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-white text-foreground/65 transition hover:border-[#C9184A]/40 hover:bg-[#FFF0EC] hover:text-[#C9184A] active:scale-90"
                    aria-label={`Print invoice for ${order.id}`}
                  >
                    <Printer size={15} />
                  </button>
                </div>
              </AdminTd>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <AdminTd colSpan={9} className="py-12 text-center text-foreground/50">No orders match your search.</AdminTd>
            </tr>
          )}
        </tbody>
      </AdminTable>

      {/* Order details / invoice modal */}
      <AdminModal
        open={Boolean(viewing)}
        onClose={() => setViewingId(null)}
        title={viewMode === "details" ? `Order ${viewing?.id}` : `Invoice ${viewing?.id}`}
        subtitle={
          viewMode === "details"
            ? "Full customer, address, and product details"
            : "Print or save as PDF"
        }
        wide
      >
        {viewing && viewMode === "details" && (
          <div className="grid gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-[#FFF8F5] p-4">
              <div className="flex items-center gap-3">
                <ReceiptText size={20} className="text-[#C9184A]" />
                <div>
                  <p className="font-bold text-foreground">Status</p>
                  <OrderStatusBadge status={viewing.status} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  Change status
                  <select
                    value={viewing.status}
                    onChange={(event) => updateOrderStatus(viewing.id, event.target.value as Order["status"])}
                    className="h-10 rounded-lg border border-border bg-white px-3 text-xs font-semibold outline-none focus:border-[#C9184A]"
                  >
                    {orderStatuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </label>
                <Button size="sm" variant="outline" onClick={() => setViewMode("invoice")}>
                  <Printer size={14} /> Print Invoice
                </Button>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="rounded-lg border border-border p-4">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C9184A]">Customer</p>
                <p className="mt-2 font-display text-lg font-bold text-foreground">{viewing.customer}</p>
                <div className="mt-2 grid gap-1.5 text-sm text-foreground/70">
                  <p><span className="font-semibold text-foreground/85">Phone:</span> {viewing.phone || "—"}</p>
                  <p><span className="font-semibold text-foreground/85">Second phone:</span> {viewing.secondaryPhone || "—"}</p>
                </div>
              </div>
              <div className="rounded-lg border border-border p-4">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C9184A]">Delivery Address</p>
                <div className="mt-2 grid gap-1.5 text-sm text-foreground/70">
                  <p><span className="font-semibold text-foreground/85">Governorate:</span> {viewing.governorate || "—"}</p>
                  <p><span className="font-semibold text-foreground/85">City:</span> {viewing.city || "—"}</p>
                  <p><span className="font-semibold text-foreground/85">Neighborhood:</span> {viewing.district || "—"}</p>
                  <p><span className="font-semibold text-foreground/85">Street:</span> {viewing.streetAddress || "—"}</p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-border p-4">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C9184A]">Products & Selected Scents</p>
              <div className="mt-3 grid gap-2">
                {(viewing.orderedItems ?? []).map((item, index) => (
                  <div key={index} className="rounded-md bg-[#FFF8F5] px-3 py-2.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-foreground">{item.productName}</span>
                        {item.selectedScent && (
                          <Badge tone="rose">{item.selectedScent}</Badge>
                        )}
                        <span className="text-foreground/50"> ×{item.quantity}</span>
                      </div>
                      <span className="font-semibold">{formatCurrency(item.unitPrice * item.quantity)}</span>
                    </div>
                    {item.customerNote && (
                      <p className="mt-1.5 flex items-start gap-1.5 rounded border border-[#C9184A]/20 bg-white px-2.5 py-1.5 text-xs text-foreground/85">
                        <MessageSquareText size={13} className="mt-0.5 shrink-0 text-[#C9184A]" />
                        <span className="break-words"><strong className="text-[#C9184A]">Note:</strong> {item.customerNote}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {viewing.notes && (
              <div className="rounded-lg border border-[#C9184A]/25 bg-[#FFF8F5] p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#C9184A]">
                  <MessageSquareText size={14} /> Customer Notes
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {viewing.notes}
                </p>
              </div>
            )}

            <div className="rounded-lg border border-border p-4">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C9184A]">Payment</p>
              <div className="mt-3 grid gap-1.5 text-sm text-foreground/75">
                <div className="flex justify-between"><span>Payment Method</span><span className="font-semibold">{paymentMethodLabel(viewing.paymentMethod)}</span></div>
                {viewing.paymentScreenshot && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-[#FFF8F5] p-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#2E7D57]">
                      <Camera size={14} /> Payment screenshot attached
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openScreenshot(viewing)}
                        className="flex items-center gap-1.5 rounded-md border border-border bg-white px-3 py-1.5 text-xs font-bold text-foreground/70 transition hover:border-[#C9184A]/40 hover:text-[#C9184A] active:scale-95"
                      >
                        <Eye size={13} /> View screenshot
                      </button>
                      {viewing.paymentId && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleDeleteSingleProof(viewing.id)}
                          className="flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-100 active:scale-95 disabled:opacity-50"
                        >
                          <Trash2 size={13} /> Delete proof
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <div className="flex justify-between"><span>Order Date</span><span className="font-semibold">{formatDate(viewing.date)}</span></div>
                {viewing.discount ? (
                  <div className="flex justify-between text-[#2E7D57]"><span>Discount</span><span className="font-semibold">-{formatCurrency(viewing.discount)}</span></div>
                ) : null}
                <div className="flex justify-between border-t border-border pt-2 font-display text-lg font-bold text-foreground">
                  <span>Total</span><span className="text-[#C9184A]">{formatCurrency(viewing.total)}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {viewing && viewMode === "invoice" && (
          <div className="grid gap-4">
            <div className="invoice-print-hide flex flex-wrap items-center justify-between gap-3">
              <Button variant="outline" size="sm" onClick={() => setViewMode("details")}>
                <ArrowLeft size={14} /> Back to details
              </Button>
              <Button size="sm" onClick={() => window.print()}>
                <Printer size={14} /> Print / Save as PDF
              </Button>
            </div>
            <Invoice order={viewing} />
          </div>
        )}
      </AdminModal>

      {/* Payment screenshot lightbox */}
      {screenshotPreview && (
        <div
          className="fixed inset-0 z-[70] grid place-items-center bg-[#1A0A0E]/80 p-4 backdrop-blur-sm"
          onClick={closeScreenshotPreview}
        >
          <button
            type="button"
            aria-label="Close screenshot"
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 active:scale-90"
          >
            <X size={20} />
          </button>
          <img
            src={screenshotPreview}
            alt="Customer payment screenshot"
            className="max-h-[88vh] max-w-full rounded-lg bg-white object-contain shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
