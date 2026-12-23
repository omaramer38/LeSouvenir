import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote,
  BarChart3,
  CreditCard,
  Eye,
  MapPin,
  MousePointerClick,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Users,
} from "lucide-react";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { MetricCard } from "../../components/admin/MetricCard";
import { Button } from "../../components/ui/Button";
import { apiAdminAnalyticsReport, type ApiAdminAnalyticsReport } from "../../api/endpoints";
import { formatCurrency, paymentMethodLabel } from "../../utils/format";

type PeriodDays = 7 | 30 | 90 | 365;

const PERIODS: { value: PeriodDays; label: string }[] = [
  { value: 7, label: "Last 7 Days" },
  { value: 30, label: "Last 30 Days" },
  { value: 90, label: "Last 90 Days" },
  { value: 365, label: "12 Months" },
];

function MiniBarChart({
  data,
  valueKey,
  color,
  formatValue,
  emptyLabel,
}: {
  data: { label: string; date: string; [key: string]: string | number }[];
  valueKey: string;
  color: string;
  formatValue: (v: number) => string;
  emptyLabel: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const values = data.map((d) => Number(d[valueKey] ?? 0));
  const maxVal = Math.max(...values, 0);

  // Condense to max 30 bars for clean display on 90D/365D
  const step = data.length > 32 ? Math.ceil(data.length / 30) : 1;
  const buckets = useMemo(() => {
    if (step === 1) return data.map((d) => ({ label: d.label, date: d.date, val: Number(d[valueKey] ?? 0) }));
    const out: { label: string; date: string; val: number }[] = [];
    for (let i = 0; i < data.length; i += step) {
      const slice = data.slice(i, i + step);
      const sum = slice.reduce((acc, item) => acc + Number(item[valueKey] ?? 0), 0);
      out.push({
        label: slice[0].label,
        date: `${slice[0].date} → ${slice[slice.length - 1].date}`,
        val: sum,
      });
    }
    return out;
  }, [data, step, valueKey]);

  if (maxVal === 0 || buckets.length === 0) {
    return (
      <div className="grid h-48 place-items-center rounded-lg border border-dashed border-border bg-[#FFF8F5]/60 text-xs font-semibold text-foreground/45">
        {emptyLabel}
      </div>
    );
  }

  const bucketMax = Math.max(...buckets.map((b) => b.val), 1);

  return (
    <div className="relative">
      {hoveredIdx !== null && buckets[hoveredIdx] && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md bg-[#1A0A0E] px-3 py-1.5 text-xs text-white">
          <span className="text-white/70">{buckets[hoveredIdx].date}</span>
          <span className="font-bold text-[#FF8FA3]">{formatValue(buckets[hoveredIdx].val)}</span>
        </div>
      )}
      <div className="flex h-44 items-end gap-1 pt-2">
        {buckets.map((bucket, idx) => {
          const heightPct = Math.max(4, Math.round((bucket.val / bucketMax) * 100));
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
            >
              <div
                className="w-full rounded-t transition-all duration-200"
                style={{
                  height: `${bucket.val === 0 ? 3 : heightPct}%`,
                  backgroundColor: bucket.val === 0 ? "rgba(201,24,74,0.1)" : color,
                  opacity: hoveredIdx === null || isHovered ? 1 : 0.45,
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[10px] font-semibold text-foreground/45">
        <span>{buckets[0]?.label}</span>
        <span>{buckets[Math.floor(buckets.length / 2)]?.label}</span>
        <span>{buckets[buckets.length - 1]?.label}</span>
      </div>
    </div>
  );
}

export function AdminAnalytics() {
  const [days, setDays] = useState<PeriodDays>(30);
  const [report, setReport] = useState<ApiAdminAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const requestSeqRef = useRef(0);

  const load = useCallback(async (selectedDays: PeriodDays, refresh = false) => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await apiAdminAnalyticsReport(selectedDays, refresh);
      if (seq !== requestSeqRef.current) return;
      setReport(res);
    } catch {
      if (seq !== requestSeqRef.current) return;
      setError("Unable to load analytics right now. Please try again.");
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void load(days);
  }, [days, load]);

  const statusTotal = useMemo(
    () => (report?.status_breakdown ?? []).reduce((sum, s) => sum + s.count, 0),
    [report],
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <AdminHeader
          title="Analytics & Reports"
          copy="Track your sales, orders, conversion rate, and store traffic."
        />
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap rounded-lg border border-border bg-white p-1">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setDays(p.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
                  days === p.value ? "bg-[#C9184A] text-white" : "text-foreground/65 hover:text-[#C9184A]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => load(days, true)} disabled={loading}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          label="Net Revenue (excl. Cancelled)"
          value={report ? formatCurrency(report.summary.revenue) : "—"}
          icon={<Banknote size={20} />}
        />
        <MetricCard
          label="Active Orders"
          value={
            report
              ? `${report.summary.active_orders}${report.summary.cancelled_orders > 0 ? ` (${report.summary.cancelled_orders} cancelled)` : ""}`
              : "—"
          }
          icon={<ShoppingCart size={20} />}
          tone="sage"
        />
        <MetricCard
          label="Average Order Value"
          value={report ? formatCurrency(report.summary.average_order_value) : "—"}
          icon={<TrendingUp size={20} />}
          tone="gold"
        />
        <MetricCard
          label="Unique Visitors"
          value={report ? String(report.summary.unique_visitors) : "—"}
          icon={<Users size={20} />}
        />
        <MetricCard
          label="Total Page Views"
          value={report ? String(report.summary.page_views) : "—"}
          icon={<Eye size={20} />}
          tone="sage"
        />
        <MetricCard
          label="Conversion Rate"
          value={report ? `${report.summary.conversion_rate}%` : "—"}
          icon={<MousePointerClick size={20} />}
          tone="gold"
        />
      </div>

      {/* Charts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-foreground">Revenue Trend</h2>
              <p className="text-xs text-foreground/55">Daily sales in EGP (excluding cancelled orders)</p>
            </div>
            <BarChart3 size={18} className="text-[#C9184A]" />
          </div>
          <MiniBarChart
            data={report?.timeline ?? []}
            valueKey="revenue"
            color="#C9184A"
            formatValue={(v) => formatCurrency(v)}
            emptyLabel="No sales recorded in this period."
          />
        </section>

        <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-foreground">Storefront Visitors</h2>
              <p className="text-xs text-foreground/55">Daily unique visitors (bots &amp; admin excluded)</p>
            </div>
            <Users size={18} className="text-[#2F6F73]" />
          </div>
          <MiniBarChart
            data={report?.timeline ?? []}
            valueKey="visitors"
            color="#2F6F73"
            formatValue={(v) => `${v} visitor${v === 1 ? "" : "s"}`}
            emptyLabel="No visitors recorded in this period yet."
          />
        </section>
      </div>

      {/* Breakdowns */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Order Status Breakdown */}
        <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-display text-xl font-bold text-foreground">Orders by Status</h2>
          {statusTotal === 0 ? (
            <p className="text-sm text-foreground/50">No orders in this period.</p>
          ) : (
            <div className="space-y-3">
              {report?.status_breakdown.map((row) => {
                const pct = Math.round((row.count / statusTotal) * 100);
                return (
                  <div key={row.status} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="capitalize text-foreground">{row.status}</span>
                      <span className="text-foreground/65">
                        {row.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#FFF0EC]">
                      <div
                        className="h-full rounded-full bg-[#C9184A]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Payment Methods Breakdown */}
        <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-foreground">Payment Methods</h2>
            <CreditCard size={18} className="text-[#C9184A]" />
          </div>
          {!report || report.payment_breakdown.length === 0 ? (
            <p className="text-sm text-foreground/50">No active orders in this period.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {report.payment_breakdown.map((row) => (
                <div key={row.method} className="rounded-lg border border-border bg-[#FFF8F5] p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-foreground/55">
                    {paymentMethodLabel(row.method)}
                  </p>
                  <p className="mt-1 font-display text-xl font-bold text-[#C9184A]">
                    {formatCurrency(row.revenue)}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-foreground/65">{row.count} orders</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Top Products & Governorates */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-foreground">Top Selling Products</h2>
            <ShoppingBag size={17} className="text-[#C9184A]" />
          </div>
          {!report || report.top_selling.length === 0 ? (
            <p className="text-sm text-foreground/50">No product sales in this period.</p>
          ) : (
            <div className="space-y-2.5">
              {report.top_selling.map((item, idx) => (
                <div key={item.name} className="flex items-center justify-between gap-2 border-b border-border/60 pb-2 last:border-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-foreground">
                      {idx + 1}. {item.name}
                    </p>
                    <p className="text-xs text-foreground/55">{item.units_sold} units sold</p>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-[#C9184A]">{formatCurrency(item.revenue)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-foreground">Most Viewed Products</h2>
            <Eye size={17} className="text-[#2F6F73]" />
          </div>
          {!report || report.most_viewed.length === 0 ? (
            <p className="text-sm text-foreground/50">No product views recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {report.most_viewed.map((item, idx) => (
                <div key={item.id} className="flex items-center justify-between gap-2 border-b border-border/60 pb-2 last:border-0">
                  <p className="truncate text-sm font-bold text-foreground">
                    {idx + 1}. {item.name}
                  </p>
                  <span className="shrink-0 rounded-full bg-[#FFF0EC] px-2.5 py-0.5 text-xs font-bold text-[#C9184A]">
                    {item.views} views
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-foreground">Top Governorates</h2>
            <MapPin size={17} className="text-[#C59B6D]" />
          </div>
          {!report || report.top_governorates.length === 0 ? (
            <p className="text-sm text-foreground/50">No governorate data in this period.</p>
          ) : (
            <div className="space-y-2.5">
              {report.top_governorates.map((gov, idx) => (
                <div key={gov.name} className="flex items-center justify-between gap-2 border-b border-border/60 pb-2 last:border-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-foreground">
                      {idx + 1}. {gov.name}
                    </p>
                    <p className="text-xs text-foreground/55">{gov.orders} orders</p>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-[#2F6F73]">{formatCurrency(gov.revenue)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
