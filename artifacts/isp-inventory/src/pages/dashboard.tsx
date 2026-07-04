import { type ElementType } from "react";
import { Link } from "wouter";
import {
  useGetDashboardStats,
  useGetMonthlyInstalls,
  useGetRecentAssignments,
  useGetProductStatusBreakdown,
} from "@workspace/api-client-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  Package, Users, ArrowRightLeft, TrendingUp,
  User, AlertTriangle, ShoppingCart, Boxes,
  UserCheck, Gift, Wifi,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/* ─── helpers ──────────────────────────────────────────────── */
function fmtCurrency(n: number) {
  return "৳" + n.toLocaleString();
}

function todayLabel() {
  return new Date().toLocaleDateString("en-GB", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
}

/* ─── KPI Card ─────────────────────────────────────────────── */
function KpiCard({
  label, value, sub, icon: Icon, gradient, loading,
}: {
  label: string;
  value?: string | number;
  sub?: string;
  icon: ElementType;
  gradient: string;
  loading?: boolean;
}) {
  return (
    <div className={cn(
      "rounded-2xl p-5 flex flex-col justify-between min-h-[130px] shadow-md relative overflow-hidden",
      gradient,
    )}>
      {/* subtle shine overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent pointer-events-none" />

      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-bold text-white/80 uppercase tracking-[0.12em] leading-tight">
          {label}
        </span>
        <div className="h-9 w-9 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0 shadow-inner">
          <Icon className="h-5 w-5 text-white" />
        </div>
      </div>

      <div className="mt-3">
        {loading ? (
          <Skeleton className="h-9 w-28 mb-1.5 bg-white/25 rounded-lg" />
        ) : (
          <p className="text-4xl font-extrabold tracking-tight text-white leading-none">{value ?? "—"}</p>
        )}
        {sub && <p className="text-xs text-white/70 mt-1.5 font-medium">{sub}</p>}
      </div>
    </div>
  );
}

/* ─── Status bar row ───────────────────────────────────────── */
const STATUS_META: Record<string, { label: string; barClass: string; textClass: string }> = {
  in_stock:  { label: "In Stock",  barClass: "bg-emerald-500", textClass: "text-emerald-600" },
  assigned:  { label: "Assigned",  barClass: "bg-blue-500",    textClass: "text-blue-600"    },
  sold:      { label: "Sold",      barClass: "bg-amber-400",   textClass: "text-amber-600"   },
  damaged:   { label: "Damaged",   barClass: "bg-red-400",     textClass: "text-red-600"     },
};

function StatusBar({ status, count, total }: { status: string; count: number; total: number }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  const meta = STATUS_META[status] ?? { label: status, barClass: "bg-gray-400", textClass: "text-gray-600" };
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-medium text-foreground">{meta.label}</span>
        <span className={cn("text-xs font-semibold tabular-nums", meta.textClass)}>
          {count} <span className="font-normal text-muted-foreground">({pct}%)</span>
        </span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all duration-500", meta.barClass)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* ─── Custom tooltip for bar chart ────────────────────────── */
function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-foreground mb-1.5">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.fill }} />
          <span className="text-muted-foreground capitalize">{p.name}:</span>
          <span className="font-medium">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

/* ─── Page ─────────────────────────────────────────────────── */
export default function Dashboard() {
  const { data: stats }            = useGetDashboardStats();
  const { data: monthly }          = useGetMonthlyInstalls();
  const { data: recentAssignments }= useGetRecentAssignments();
  const { data: statusBreakdown }  = useGetProductStatusBreakdown();

  const statsAny        = stats as any;
  const totalRevenue    = statsAny?.totalRevenue    ?? 0;
  const walkinCount     = statsAny?.walkinAssignments ?? 0;
  const lowStock: { subCategory: string; parentCategory: string; count: number; unit: string; remainingMeters: number }[] =
    statsAny?.lowStock ?? [];

  const loading = stats === undefined;

  const statusTotal = (statusBreakdown ?? []).reduce((s, r) => s + r.count, 0);

  /* last 6 months only — avoids the sparse-chart problem */
  const chartData = (monthly ?? []).slice(-6);

  return (
    <div className="space-y-6">

      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">System overview and activity</p>
        </div>
        <span className="hidden sm:block text-xs text-muted-foreground mt-1">{todayLabel()}</span>
      </div>

      {/* ── KPI cards — unified 4-col grid ──────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Revenue — reuse KpiCard style manually for currency value */}
        <div className={cn(
          "rounded-2xl p-5 flex flex-col justify-between min-h-[130px] shadow-md relative overflow-hidden",
          "bg-gradient-to-br from-blue-500 to-blue-700",
        )}>
          <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent pointer-events-none" />
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-bold text-white/80 uppercase tracking-[0.12em]">Total Revenue</span>
            <div className="h-9 w-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <TrendingUp className="h-5 w-5 text-white" />
            </div>
          </div>
          <div className="mt-3">
            {loading ? <Skeleton className="h-9 w-28 bg-white/25 rounded-lg" /> : (
              <p className="text-4xl font-extrabold tracking-tight text-white leading-none">{fmtCurrency(totalRevenue)}</p>
            )}
            <p className="text-xs text-white/70 mt-1.5 font-medium">
              {stats ? `${stats.paidAssignments} paid assignments` : ""}
            </p>
          </div>
        </div>

        <KpiCard
          label="Total Products"
          value={stats?.totalProducts}
          sub={stats ? `${stats.inStock} in stock · ${stats.assigned} assigned` : undefined}
          icon={Package}
          gradient="bg-gradient-to-br from-violet-500 to-purple-700"
          loading={loading}
        />
        <KpiCard
          label="Active Clients"
          value={stats?.activeClients}
          sub={stats ? `${stats.totalClients} total registered` : undefined}
          icon={Users}
          gradient="bg-gradient-to-br from-fuchsia-500 to-pink-600"
          loading={loading}
        />
        <KpiCard
          label="Total Assignments"
          value={stats ? stats.paidAssignments + stats.freeAssignments : undefined}
          sub={stats ? `${stats.paidAssignments} paid · ${stats.freeAssignments} free` : undefined}
          icon={ArrowRightLeft}
          gradient="bg-gradient-to-br from-cyan-500 to-sky-600"
          loading={loading}
        />
      </div>

      {/* ── Secondary KPIs ──────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <KpiCard
          label="In Stock"
          value={stats?.inStock}
          sub={stats?.damaged ? `${stats.damaged} damaged` : "No damaged items"}
          icon={Boxes}
          gradient="bg-gradient-to-br from-emerald-400 to-teal-600"
          loading={loading}
        />
        <KpiCard
          label="Employees"
          value={stats ? statsAny?.totalEmployees ?? "—" : undefined}
          sub="Active staff"
          icon={UserCheck}
          gradient="bg-gradient-to-br from-teal-400 to-cyan-600"
          loading={loading}
        />
        <KpiCard
          label="Walk-in Sales"
          value={loading ? undefined : walkinCount}
          sub="No registered client"
          icon={User}
          gradient="bg-gradient-to-br from-amber-400 to-orange-500"
          loading={loading}
        />
        <KpiCard
          label="Free Installs"
          value={stats?.freeAssignments}
          sub="Complimentary assignments"
          icon={Gift}
          gradient="bg-gradient-to-br from-rose-500 to-pink-600"
          loading={loading}
        />
      </div>

      {/* ── Charts row ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Monthly Installs bar chart */}
        <div className="lg:col-span-2 bg-card border rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-sm font-semibold">Monthly Installs</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Last 6 months — paid vs free</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-blue-500" />Paid
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" />Free
              </span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} margin={{ top: 0, right: 4, left: -24, bottom: 0 }} barGap={3}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                tickLine={false} axisLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                tickLine={false} axisLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: "hsl(var(--muted))", radius: 4 }} />
              <Bar dataKey="paid" name="Paid" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="free" name="Free" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Right column */}
        <div className="space-y-4">

          {/* Inventory status — horizontal bars */}
          <div className="bg-card border rounded-xl p-5 shadow-sm">
            <h2 className="text-sm font-semibold mb-4">Inventory Status</h2>
            {statusBreakdown === undefined ? (
              <div className="space-y-4">
                {[1,2,3].map(i => <Skeleton key={i} className="h-6 w-full" />)}
              </div>
            ) : (
              <div className="space-y-4">
                {(statusBreakdown ?? [])
                  .filter(s => s.count > 0)
                  .sort((a, b) => {
                    const order = ["in_stock","assigned","sold","damaged"];
                    const ai = order.indexOf(a.status); const bi = order.indexOf(b.status);
                    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
                  })
                  .map(s => (
                    <StatusBar key={s.status} status={s.status} count={s.count} total={statusTotal} />
                  ))
                }
                {statusTotal === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-2">No products yet</p>
                )}
                <p className="text-[11px] text-muted-foreground text-right pt-1">{statusTotal} total products</p>
              </div>
            )}
          </div>

          {/* Low stock alert */}
          {lowStock.length > 0 && (
            <div className="bg-card border border-amber-200 rounded-xl p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-6 w-6 rounded-md bg-amber-100 flex items-center justify-center">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                </div>
                <h2 className="text-sm font-semibold">Low Stock</h2>
              </div>
              <div className="space-y-2">
                {lowStock.map((item) => {
                  const isFiber = item.unit === "meter";
                  const displayLabel = isFiber
                    ? `${item.remainingMeters}m`
                    : `${item.count}`;
                  const isLow = isFiber ? item.remainingMeters <= 100 : item.count <= 2;
                  return (
                    <div key={item.subCategory} className="flex items-center justify-between py-0.5">
                      <span className="text-xs text-muted-foreground truncate pr-2">
                        {item.parentCategory
                          ? <><span className="text-foreground/50">{item.parentCategory}</span> › {item.subCategory}</>
                          : item.subCategory}
                      </span>
                      <span className={cn(
                        "text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0",
                        isLow ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700",
                      )}>
                        {displayLabel} left
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Recent Assignments ──────────────────────────────── */}
      <div className="bg-card border rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Recent Assignments</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Latest 10 product assignments</p>
          </div>
          <Link href="/assignments">
            <span className="text-xs font-medium text-primary hover:underline cursor-pointer flex items-center gap-0.5">
              View all →
            </span>
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left px-5 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Product</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Recipient</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Assigned By</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Type</th>
                <th className="text-right px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Amount</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide hidden sm:table-cell">Date</th>
                <th className="text-left px-5 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Status</th>
              </tr>
            </thead>
            <tbody>
              {(recentAssignments ?? []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-muted-foreground">
                    <ShoppingCart className="h-8 w-8 mx-auto mb-2 opacity-25" />
                    <p className="text-sm">No assignments yet</p>
                  </td>
                </tr>
              ) : (
                (recentAssignments ?? []).map((a) => {
                  const aAny      = a as any;
                  const isWalkin  = !a.clientId && !!aAny.walkinName;
                  const recipient = a.client?.name ?? aAny.walkinName ?? "—";
                  const recipSub  = isWalkin ? aAny.walkinPhone : a.client?.connectionId;
                  const initials  = recipient.slice(0, 2).toUpperCase();

                  return (
                    <tr key={a.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">

                      {/* Product */}
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                            <Wifi className="h-3.5 w-3.5 text-blue-500" />
                          </div>
                          <div>
                            <p className="font-medium text-sm leading-tight">{a.product?.name ?? "—"}</p>
                            <p className="text-[11px] text-muted-foreground">{a.product?.subCategory}</p>
                          </div>
                        </div>
                      </td>

                      {/* Recipient */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className={cn(
                            "h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0",
                            isWalkin ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700",
                          )}>
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{recipient}</p>
                            {recipSub && <p className="text-[11px] text-muted-foreground">{recipSub}</p>}
                          </div>
                        </div>
                      </td>

                      {/* Assigned by */}
                      <td className="px-4 py-3 text-sm text-muted-foreground hidden md:table-cell">
                        {a.employee?.name ?? "—"}
                      </td>

                      {/* Type */}
                      <td className="px-4 py-3">
                        <span className={cn(
                          "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold",
                          a.saleType === "paid"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-emerald-100 text-emerald-700",
                        )}>
                          {a.saleType === "paid" ? "Paid" : "Free"}
                        </span>
                      </td>

                      {/* Amount */}
                      <td className="px-4 py-3 text-right">
                        {a.saleType === "free" ? (
                          <span className="text-emerald-600 text-xs font-semibold">—</span>
                        ) : a.amount != null ? (
                          <span className="font-semibold text-sm tabular-nums">{fmtCurrency(Number(a.amount))}</span>
                        ) : "—"}
                      </td>

                      {/* Date */}
                      <td className="px-4 py-3 text-xs text-muted-foreground hidden sm:table-cell tabular-nums">
                        {a.installDate}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-3">
                        <span className={cn(
                          "inline-flex items-center gap-1.5 text-[11px] font-semibold",
                          a.status === "active" ? "text-emerald-700" : "text-muted-foreground",
                        )}>
                          <span className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            a.status === "active" ? "bg-emerald-500" : "bg-gray-400",
                          )} />
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
