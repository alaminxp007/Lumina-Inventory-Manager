import { useState, useMemo, type ElementType } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area, LineChart, Line,
} from "recharts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Package, TrendingUp, AlertTriangle, CheckCircle2,
  Download, CreditCard, BarChart2, FileText, Boxes,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtCurrency(n: number) {
  return "৳" + n.toLocaleString();
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function authFetch(url: string) {
  const token = localStorage.getItem("isp_token");
  return fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {}, credentials: "include" });
}

function csvCell(v: string | number): string {
  const s = String(v);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const lines = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))];
  const csv   = lines.join("\n");
  const blob  = new Blob([csv], { type: "text/csv" });
  const url   = URL.createObjectURL(blob);
  const a     = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

/** Build the ISO YYYY-MM key for position i in a 12-month array (0 = oldest). */
function isoKeyForIdx(i: number, total = 12): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - (total - 1 - i));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// ── KPI Card (matches dashboard.tsx exactly) ──────────────────────────────────

function KpiCard({
  label, value, sub, icon: Icon, from, to, loading,
}: {
  label: string; value?: string | number; sub?: string;
  icon: ElementType; from: string; to: string; loading?: boolean;
}) {
  return (
    <div
      className="rounded-xl flex flex-col justify-between shadow-md relative overflow-hidden"
      style={{ background: `linear-gradient(to right, ${to}, ${from})`, padding: "10px 12px", minHeight: 0 }}
    >
      <div className="absolute inset-0 pointer-events-none"
        style={{ background: "linear-gradient(to bottom, rgba(255,255,255,.10) 0%, transparent 50%)" }} />
      <div className="flex items-center justify-between gap-2">
        <span style={{ fontSize: 10, letterSpacing: "0.08em" }}
          className="font-bold text-white/80 uppercase leading-none">
          {label}
        </span>
        <div className="h-6 w-6 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: "rgba(255,255,255,.22)" }}>
          <Icon className="h-3.5 w-3.5 text-white" />
        </div>
      </div>
      <div className="mt-1.5">
        {loading ? (
          <div className="h-6 w-20 rounded animate-pulse"
            style={{ background: "rgba(255,255,255,.25)" }} />
        ) : (
          <p className="font-extrabold text-white leading-none"
            style={{ fontSize: 24, letterSpacing: "-0.02em" }}>{value ?? "—"}</p>
        )}
        {sub && (
          <p className="font-medium mt-0.5 leading-none"
            style={{ fontSize: 10, color: "rgba(255,255,255,.70)" }}>{sub}</p>
        )}
      </div>
    </div>
  );
}

// ── Chart Tooltip (matches dashboard.tsx) ─────────────────────────────────────

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-foreground mb-1.5">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.fill ?? p.stroke }} />
          <span className="text-muted-foreground capitalize">{p.name}:</span>
          <span className="font-medium">{typeof p.value === "number" && p.name?.toLowerCase().includes("revenue") ||
            p.name?.toLowerCase().includes("cost") || p.name?.toLowerCase().includes("profit") ||
            p.name?.toLowerCase().includes("paid") || p.name?.toLowerCase().includes("due")
            ? fmtCurrency(p.value) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

function PieTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="bg-card border rounded-lg px-3 py-2 shadow-lg text-xs">
      <span className="inline-block h-2 w-2 rounded-full mr-1.5"
        style={{ background: p.payload.fill ?? p.fill }} />
      <span className="font-semibold">{p.name}</span>
      <span className="ml-2 text-muted-foreground">{p.value}</span>
    </div>
  );
}

// ── Section wrapper ───────────────────────────────────────────────────────────

function Section({ title, action, children }: {
  title: string; action?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 border-b bg-muted/20">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

// ── Table shell ───────────────────────────────────────────────────────────────

function TableHead({ cols }: { cols: string[] }) {
  return (
    <thead>
      <tr className="bg-muted/30">
        {cols.map((c) => (
          <th key={c} className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground whitespace-nowrap">
            {c}
          </th>
        ))}
      </tr>
    </thead>
  );
}

// ── STATUS meta (matches dashboard.tsx) ──────────────────────────────────────

const STATUS_META: Record<string, { label: string; barClass: string; textClass: string; fill: string }> = {
  in_stock: { label: "In Stock",  barClass: "bg-emerald-500", textClass: "text-emerald-600", fill: "#10b981" },
  assigned: { label: "Assigned",  barClass: "bg-blue-500",    textClass: "text-blue-600",    fill: "#3b82f6" },
  sold:     { label: "Sold",      barClass: "bg-amber-400",   textClass: "text-amber-600",   fill: "#f59e0b" },
  damaged:  { label: "Damaged",   barClass: "bg-red-400",     textClass: "text-red-600",     fill: "#ef4444" },
};

// ─────────────────────────────────────────────────────────────────────────────
// ── Inventory Tab ─────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

function InventoryTab() {
  const { can } = useAuth();
  const canPrint = can("reports", "print");
  const { data: stats }    = useQuery({
    queryKey: ["dashboardStats"],
    queryFn: () => authFetch("/api/dashboard/stats").then((r) => r.json()),
  });
  const { data: breakdown } = useQuery<{ status: string; count: number }[]>({
    queryKey: ["productStatusBreakdown"],
    queryFn: () => authFetch("/api/dashboard/product-status-breakdown").then((r) => r.json()),
  });
  const { data: charts } = useQuery<{
    categoryStock: { name: string; count: number }[];
    salesReport: { name: string; remainingQty: number; soldQty: number }[];
  }>({
    queryKey: ["dashboardCharts"],
    queryFn: () => authFetch("/api/dashboard/charts").then((r) => r.json()),
  });

  const total    = useMemo(() => (breakdown ?? []).reduce((s, r) => s + r.count, 0), [breakdown]);
  const inStock  = breakdown?.find((r) => r.status === "in_stock")?.count ?? 0;
  const assigned = breakdown?.find((r) => r.status === "assigned")?.count  ?? 0;
  const sold     = breakdown?.find((r) => r.status === "sold")?.count      ?? 0;
  const damaged  = breakdown?.find((r) => r.status === "damaged")?.count   ?? 0;
  const loading  = stats === undefined;

  const pieData = (breakdown ?? []).map((r) => ({
    name: STATUS_META[r.status]?.label ?? r.status,
    value: r.count,
    fill: STATUS_META[r.status]?.fill ?? "#94a3b8",
  }));

  const catData  = charts?.categoryStock ?? [];

  const handleCsvInventory = () => {
    downloadCSV(
      "inventory_report.csv",
      ["Status", "Count", "Percentage"],
      (breakdown ?? []).map((r) => [
        STATUS_META[r.status]?.label ?? r.status,
        r.count,
        total > 0 ? ((r.count / total) * 100).toFixed(1) + "%" : "0%",
      ])
    );
  };
  const handleCsvCategory = () => {
    downloadCSV(
      "category_stock.csv",
      ["Category", "Count"],
      catData.map((r) => [r.name, r.count])
    );
  };

  return (
    <div className="space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Products" value={stats?.totalProducts} sub="all categories"
          icon={Package} from="#8b5cf6" to="#6d28d9" loading={loading} />
        <KpiCard label="Assigned" value={assigned}
          sub={total > 0 ? `${((assigned / total) * 100).toFixed(1)}% utilisation` : undefined}
          icon={CheckCircle2} from="#3b82f6" to="#1d4ed8" loading={loading} />
        <KpiCard label="In Stock" value={inStock} sub="ready to deploy"
          icon={Boxes} from="#34d399" to="#0d9488" loading={loading} />
        <KpiCard label="Damaged / Sold" value={damaged + sold} sub="needs attention"
          icon={AlertTriangle} from="#f87171" to="#dc2626" loading={loading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Status breakdown bar */}
        <Section title="Stock by Category"
          action={canPrint && (
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5" onClick={handleCsvCategory}>
              <Download className="h-3 w-3" /> CSV
            </Button>
          )}>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={catData} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip content={<ChartTooltip />} cursor={false} />
                <Bar dataKey="count" name="Items" fill="#3b82f6" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>

        {/* Pie status breakdown */}
        <Section title="Overall Status Breakdown"
          action={canPrint && (
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5" onClick={handleCsvInventory}>
              <Download className="h-3 w-3" /> CSV
            </Button>
          )}>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                  paddingAngle={3} dataKey="value">
                  {pieData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            {/* Legend */}
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-2">
              {pieData.map((e) => (
                <span key={e.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: e.fill }} />
                  {e.name}: <span className="font-medium text-foreground">{e.value}</span>
                </span>
              ))}
            </div>
          </div>
        </Section>
      </div>

      {/* Status progress bars (matches dashboard.tsx pattern) */}
      <Section title="Product Status Detail">
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(breakdown ?? []).map((r) => {
            const pct = total > 0 ? Math.round((r.count / total) * 100) : 0;
            const meta = STATUS_META[r.status] ?? { label: r.status, barClass: "bg-gray-400", textClass: "text-gray-600", fill: "#94a3b8" };
            return (
              <div key={r.status}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-foreground">{meta.label}</span>
                  <span className={cn("text-xs font-semibold tabular-nums", meta.textClass)}>
                    {r.count} <span className="font-normal text-muted-foreground">({pct}%)</span>
                  </span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className={cn("h-full rounded-full transition-all duration-500", meta.barClass)}
                    style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── Payments Tab ──────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

interface Payment {
  id: number;
  clientId: number | null;
  walkinName: string | null;
  employeeId: number;
  installDate: string;
  amount: number;
  discount: number;
  method: string;
  createdAt: string;
}

function PaymentTab() {
  const { can } = useAuth();
  const canPrint = can("reports", "print");
  const { data: payments = [], isLoading } = useQuery<Payment[]>({
    queryKey: ["/api/payments"],
    queryFn: () => authFetch("/api/payments").then((r) => r.json()),
  });
  const { data: assignments = [] } = useQuery<any[]>({
    queryKey: ["/api/assignments"],
    queryFn: () => authFetch("/api/assignments").then((r) => r.json()),
  });

  // ── Monthly bucketing (YYYY-MM keys, include discount in credited amount) ──
  const monthlyPaid = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of payments) {
      const key = (p.installDate ?? p.createdAt ?? "").slice(0, 7);
      if (!key) continue;
      // Match payments.tsx: amount + discount counts as credited
      map.set(key, (map.get(key) ?? 0) + Number(p.amount ?? 0) + Number(p.discount ?? 0));
    }
    return map;
  }, [payments]);

  const monthlyDue = useMemo(() => {
    const owedMap = new Map<string, number>();
    for (const a of assignments as any[]) {
      if (a.saleType !== "paid" || !a.amount) continue;
      const key = (a.installDate ?? "").slice(0, 7);
      if (!key) continue;
      owedMap.set(key, (owedMap.get(key) ?? 0) + Number(a.amount));
    }
    return owedMap;
  }, [assignments]);

  // Chart: last 7 months with canonical YYYY-MM keys
  const chartData = useMemo(() => {
    const keys = new Set([...monthlyPaid.keys(), ...monthlyDue.keys()]);
    return Array.from(keys)
      .sort()
      .slice(-7)
      .map((k) => {
        const paid = monthlyPaid.get(k) ?? 0;
        const owed = monthlyDue.get(k) ?? 0;
        const due  = Math.max(0, owed - paid);
        const label = new Date(k + "-02").toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
        return { month: label, paid, due };
      });
  }, [monthlyPaid, monthlyDue]);

  // Totals — include discount in credited (matches payments.tsx logic)
  const totalPaid = useMemo(() =>
    payments.reduce((s, p) => s + Number(p.amount ?? 0) + Number(p.discount ?? 0), 0),
  [payments]);
  const totalOwed = useMemo(() =>
    (assignments as any[])
      .filter((a) => a.saleType === "paid" && a.amount)
      .reduce((s: number, a: any) => s + Number(a.amount), 0),
  [assignments]);
  const totalDue = Math.max(0, totalOwed - totalPaid);

  const recentPayments = payments
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 50);

  const handleCsvPayments = () => {
    downloadCSV(
      "payment_records.csv",
      ["Date", "Client / Walk-in", "Amount", "Discount", "Method", "Install Date"],
      recentPayments.map((p) => [
        fmtDate(p.createdAt),
        p.walkinName ?? (p.clientId ? `Client #${p.clientId}` : "—"),
        Number(p.amount),
        Number(p.discount ?? 0),
        p.method,
        fmtDate(p.installDate),
      ])
    );
  };
  const handleCsvMonthly = () => {
    downloadCSV(
      "monthly_payment_summary.csv",
      ["Month", "Paid (৳)", "Outstanding Due (৳)"],
      chartData.map((r) => [r.month, r.paid, r.due])
    );
  };

  const loading = isLoading;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard label="Total Collected" value={fmtCurrency(totalPaid)}
          sub={`${payments.length} payments`}
          icon={CheckCircle2} from="#34d399" to="#0d9488" loading={loading} />
        <KpiCard label="Outstanding Due" value={fmtCurrency(totalDue)}
          sub="unpaid assignments"
          icon={AlertTriangle} from="#f87171" to="#dc2626" loading={loading} />
        <KpiCard label="Collection Rate"
          value={totalOwed > 0 ? `${((totalPaid / totalOwed) * 100).toFixed(1)}%` : "—"}
          sub="paid vs total billed"
          icon={TrendingUp} from="#3b82f6" to="#1d4ed8" loading={loading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Section title="Monthly Paid vs Outstanding"
          action={canPrint && (
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5" onClick={handleCsvMonthly}>
              <Download className="h-3 w-3" /> CSV
            </Button>
          )}>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip content={<ChartTooltip />} cursor={false} />
                <Bar dataKey="paid" name="Paid"        fill="#10b981" radius={[3, 3, 0, 0]} />
                <Bar dataKey="due"  name="Outstanding" fill="#f87171" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>

        <Section title="Paid vs Due Breakdown">
          <div className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={[
                    { name: "Collected", value: totalPaid, fill: "#10b981" },
                    { name: "Outstanding", value: totalDue, fill: "#f87171" },
                  ]}
                  cx="50%" cy="50%" innerRadius={60} outerRadius={88}
                  paddingAngle={4} dataKey="value">
                  <Cell fill="#10b981" />
                  <Cell fill="#f87171" />
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex justify-center gap-6 mt-2">
              {[{ label: "Collected", fill: "#10b981", value: totalPaid },
                { label: "Outstanding", fill: "#f87171", value: totalDue }].map((e) => (
                <span key={e.label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: e.fill }} />
                  {e.label}: <span className="font-medium text-foreground">{fmtCurrency(e.value)}</span>
                </span>
              ))}
            </div>
          </div>
        </Section>
      </div>

      {/* Payment records table */}
      <Section title="Payment Records (recent 50)"
        action={canPrint && (
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5" onClick={handleCsvPayments}>
            <Download className="h-3 w-3" /> Download CSV
          </Button>
        )}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <TableHead cols={["Date", "Client / Walk-in", "Amount", "Method", "Install Date"]} />
            <tbody>
              {recentPayments.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground text-sm">No payments found</td></tr>
              )}
              {recentPayments.map((p) => (
                <tr key={p.id} className="border-t border-border hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{fmtDate(p.createdAt)}</td>
                  <td className="px-4 py-2.5 font-medium">{p.walkinName ?? (p.clientId ? `Client #${p.clientId}` : "—")}</td>
                  <td className="px-4 py-2.5 font-semibold text-emerald-600">{fmtCurrency(Number(p.amount))}</td>
                  <td className="px-4 py-2.5">
                    <span className={cn(
                      "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border",
                      p.method === "cash"  ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                      p.method === "bkash" ? "bg-pink-50 text-pink-700 border-pink-200" :
                      p.method === "nagad" ? "bg-orange-50 text-orange-700 border-orange-200" :
                                            "bg-blue-50 text-blue-700 border-blue-200"
                    )}>
                      {p.method === "cash" ? "Cash" : p.method === "bkash" ? "bKash" :
                       p.method === "nagad" ? "Nagad" : "Bank"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{fmtDate(p.installDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── Profit Tab ────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

// Correct API shape for /api/dashboard/monthly-installs
interface MonthlyInstall {
  month: string;   // "Jul 26" (short month, 2-digit year)
  paid: number;
  free: number;
  total: number;   // paid + free
}

function ProfitTab() {
  const { can } = useAuth();
  const canPrint = can("reports", "print");
  const { data: monthly = [], isLoading } = useQuery<MonthlyInstall[]>({
    queryKey: ["monthlyInstalls"],
    queryFn: () => authFetch("/api/dashboard/monthly-installs").then((r) => r.json()),
  });
  const { data: stats } = useQuery({
    queryKey: ["dashboardStats"],
    queryFn: () => authFetch("/api/dashboard/stats").then((r) => r.json()),
  });

  const chartData = useMemo(() =>
    monthly.slice(-7).map((m) => ({ month: m.month, installs: m.total, paid: m.paid, free: m.free })),
  [monthly]);

  const totalRevenue = (stats as any)?.totalRevenue ?? 0;
  const loading = isLoading || stats === undefined;
  const avgInstalls = monthly.length > 0
    ? (monthly.reduce((s, m) => s + m.total, 0) / monthly.length).toFixed(1)
    : "—";
  const thisMonth = chartData[chartData.length - 1]?.installs ?? 0;

  const handleCsvProfit = () => {
    downloadCSV(
      "monthly_installs.csv",
      ["Month", "Paid Installs", "Free Installs", "Total"],
      monthly.map((m) => [m.month, m.paid, m.free, m.total])
    );
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard label="Total Revenue" value={fmtCurrency(totalRevenue)}
          sub="all time" icon={TrendingUp} from="#3b82f6" to="#1d4ed8" loading={loading} />
        <KpiCard label="This Month" value={`${thisMonth} installs`}
          sub="new installations" icon={BarChart2} from="#d946ef" to="#db2777" loading={loading} />
        <KpiCard label="Avg / Month" value={avgInstalls}
          sub="average installs" icon={Package} from="#34d399" to="#0d9488" loading={loading} />
      </div>

      {/* Install trend */}
      <Section title="Monthly Installation Trend"
        action={canPrint && (
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5" onClick={handleCsvProfit}>
            <Download className="h-3 w-3" /> CSV
          </Button>
        )}>
        <div className="p-4">
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="colorInstalls" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="installs" name="Total"
                stroke="#3b82f6" fill="url(#colorInstalls)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Section>

      {/* Monthly table */}
      <Section title="Monthly Breakdown"
        action={canPrint && (
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5" onClick={handleCsvProfit}>
            <Download className="h-3 w-3" /> Download CSV
          </Button>
        )}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <TableHead cols={["Month", "Paid Installs", "Free Installs", "Total", "Trend"]} />
            <tbody>
              {monthly.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground text-sm">No data available</td></tr>
              )}
              {monthly.slice().reverse().map((m, i) => {
                const max = Math.max(...monthly.map((x) => x.total), 1);
                const pct = Math.round((m.total / max) * 100);
                return (
                  <tr key={i} className="border-t border-border hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-2.5 font-medium">{m.month}</td>
                    <td className="px-4 py-2.5 text-blue-600 font-semibold tabular-nums">{m.paid}</td>
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums">{m.free}</td>
                    <td className="px-4 py-2.5 font-bold tabular-nums">{m.total}</td>
                    <td className="px-4 py-2.5 w-48">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-blue-500 rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-muted-foreground w-8 text-right tabular-nums">{pct}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── Monthly Statement Tab ─────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

function MonthlyTab() {
  const { can } = useAuth();
  const canPrint = can("reports", "print");
  // monthly array has 12 items, index 0 = oldest (12 months ago), index 11 = current
  const { data: monthly = [] } = useQuery<MonthlyInstall[]>({
    queryKey: ["monthlyInstalls"],
    queryFn: () => authFetch("/api/dashboard/monthly-installs").then((r) => r.json()),
  });
  const { data: payments = [] } = useQuery<Payment[]>({
    queryKey: ["/api/payments"],
    queryFn: () => authFetch("/api/payments").then((r) => r.json()),
  });

  // Build a map: YYYY-MM → payments for that month
  // Use isoKeyForIdx to align with the monthly array (index 0 = 11 months ago)
  const paymentsByIsoKey = useMemo(() => {
    const map = new Map<string, Payment[]>();
    for (const p of payments) {
      const key = (p.installDate ?? p.createdAt ?? "").slice(0, 7);
      if (!key) continue;
      const list = map.get(key) ?? [];
      list.push(p);
      map.set(key, list);
    }
    return map;
  }, [payments]);

  // months displayed newest-first: index 0 = most recent
  const months = monthly.slice().reverse();
  // When reversed, index i in `months` corresponds to original index (11 - i)
  // So isoKey for months[i] = isoKeyForIdx(11 - i, 12)
  const isoKeyForMonth = (reversedIdx: number) => isoKeyForIdx(monthly.length - 1 - reversedIdx, monthly.length);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const selected = months[selectedIdx];

  const monthPayments = useMemo(() => {
    if (!selected) return [];
    const key = isoKeyForMonth(selectedIdx);
    return paymentsByIsoKey.get(key) ?? [];
  }, [selected, selectedIdx, paymentsByIsoKey]);

  const monthRevenue = useMemo(() =>
    monthPayments.reduce((s, p) => s + Number(p.amount ?? 0) + Number(p.discount ?? 0), 0),
  [monthPayments]);

  // Trend chart (chronological)
  const trendData = useMemo(() =>
    monthly.map((m) => ({ month: m.month, installs: m.total })),
  [monthly]);

  const handleCsvStatement = () => {
    if (!selected) return;
    downloadCSV(
      `statement_${selected.month.replace(/ /g, "_")}.csv`,
      ["Metric", "Value"],
      [
        ["Month",             selected.month],
        ["New Installs",      selected.total],
        ["Paid Installs",     selected.paid],
        ["Free Installs",     selected.free],
        ["Revenue Collected", fmtCurrency(monthRevenue)],
        ["Payment Records",   monthPayments.length],
      ]
    );
  };
  const handleCsvAll = () => {
    downloadCSV(
      "all_monthly_statements.csv",
      ["Month", "Total Installs", "Paid", "Free"],
      monthly.map((m) => [m.month, m.total, m.paid, m.free])
    );
  };

  return (
    <div className="space-y-5">
      {/* Month picker strip */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm text-muted-foreground shrink-0">Select month:</span>
        <div className="flex flex-wrap gap-1">
          {months.map((m, i) => (
            <button key={m.month}
              onClick={() => setSelectedIdx(i)}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                i === selectedIdx
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:bg-muted/70"
              )}>
              {m.month}
            </button>
          ))}
        </div>
        {canPrint && (
          <Button size="sm" variant="outline" className="ml-auto h-7 text-xs gap-1.5" onClick={handleCsvAll}>
            <Download className="h-3 w-3" /> All Months CSV
          </Button>
        )}
      </div>

      {/* Statement card */}
      {selected && (
        <div className="rounded-xl border-2 border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b bg-muted/20">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold mb-0.5">Monthly Statement</p>
              <h2 className="text-lg font-bold">{selected.month}</h2>
            </div>
            {canPrint && (
              <Button size="sm" className="gap-1.5 text-xs h-8" onClick={handleCsvStatement}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
            )}
          </div>
          <div className="p-5 space-y-5">
            {/* KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: "Total Installs",    value: selected.total,            suffix: "",         textClass: "text-foreground"   },
                { label: "Paid Installs",     value: selected.paid,             suffix: "",         textClass: "text-blue-600"     },
                { label: "Free Installs",     value: selected.free,             suffix: "",         textClass: "text-muted-foreground" },
                { label: "Revenue Collected", value: fmtCurrency(monthRevenue), suffix: "",         textClass: "text-emerald-600"  },
              ].map(({ label, value, suffix, textClass }) => (
                <div key={label} className="rounded-xl border border-border p-4">
                  <p className="text-xs text-muted-foreground mb-1">{label}</p>
                  <p className={cn("text-2xl font-bold tracking-tight", textClass)}>
                    {value}<span className="text-sm font-normal text-muted-foreground">{suffix}</span>
                  </p>
                </div>
              ))}
            </div>

            {/* Trend mini chart */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wide">12-Month Installation Trend</p>
              <ResponsiveContainer width="100%" height={130}>
                <LineChart data={trendData} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line type="monotone" dataKey="installs" name="Installs"
                    stroke="#3b82f6" strokeWidth={2} dot={{ r: 3, fill: "#3b82f6" }}
                    activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Payments this month */}
            {monthPayments.length > 0 ? (
              <div>
                <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wide">
                  Payments This Month ({monthPayments.length})
                </p>
                <div className="rounded-lg border border-border overflow-hidden">
                  <table className="w-full text-sm">
                    <TableHead cols={["Install Date", "Client / Walk-in", "Amount", "Discount", "Method"]} />
                    <tbody>
                      {monthPayments.map((p) => (
                        <tr key={p.id} className="border-t border-border hover:bg-muted/20 transition-colors">
                          <td className="px-4 py-2 text-xs text-muted-foreground whitespace-nowrap">{fmtDate(p.installDate)}</td>
                          <td className="px-4 py-2 font-medium">{p.walkinName ?? (p.clientId ? `Client #${p.clientId}` : "—")}</td>
                          <td className="px-4 py-2 font-semibold text-emerald-600">{fmtCurrency(Number(p.amount))}</td>
                          <td className="px-4 py-2 text-muted-foreground">
                            {Number(p.discount ?? 0) > 0 ? fmtCurrency(Number(p.discount)) : "—"}
                          </td>
                          <td className="px-4 py-2 capitalize text-xs text-muted-foreground">{p.method}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4 border border-dashed border-border rounded-lg">
                No payment records for {selected.month}
              </p>
            )}
          </div>
        </div>
      )}

      {/* All months overview table */}
      <Section title="All Months Overview"
        action={canPrint && (
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5" onClick={handleCsvAll}>
            <Download className="h-3 w-3" /> Download CSV
          </Button>
        )}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <TableHead cols={["Month", "Total Installs", "Paid", "Free", "Trend"]} />
            <tbody>
              {months.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground text-sm">No data available</td></tr>
              )}
              {months.map((m, i) => {
                const max = Math.max(...months.map((x) => x.total), 1);
                const pct = Math.round((m.total / max) * 100);
                return (
                  <tr key={i}
                    className={cn(
                      "border-t border-border transition-colors cursor-pointer",
                      i === selectedIdx ? "bg-primary/5" : "hover:bg-muted/20"
                    )}
                    onClick={() => setSelectedIdx(i)}>
                    <td className="px-4 py-2.5 font-medium">{m.month}</td>
                    <td className="px-4 py-2.5 font-bold tabular-nums">{m.total}</td>
                    <td className="px-4 py-2.5 text-blue-600 tabular-nums">{m.paid}</td>
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums">{m.free}</td>
                    <td className="px-4 py-2.5 w-40">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-muted-foreground w-8 text-right tabular-nums">{m.total}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── Main Page ─────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      {/* Header — matches every other page */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><BarChart2 className="h-6 w-6 text-primary" />Reports</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Analytics, summaries and CSV exports</p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="inventory" className="space-y-5">
        <TabsList className="h-9">
          <TabsTrigger value="inventory" className="gap-1.5 text-xs">
            <Package className="h-3.5 w-3.5" /> Inventory
          </TabsTrigger>
          <TabsTrigger value="payments" className="gap-1.5 text-xs">
            <CreditCard className="h-3.5 w-3.5" /> Payments
          </TabsTrigger>
          <TabsTrigger value="profit" className="gap-1.5 text-xs">
            <TrendingUp className="h-3.5 w-3.5" /> Installs &amp; Growth
          </TabsTrigger>
          <TabsTrigger value="monthly" className="gap-1.5 text-xs">
            <FileText className="h-3.5 w-3.5" /> Monthly Statement
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inventory"><InventoryTab /></TabsContent>
        <TabsContent value="payments"><PaymentTab /></TabsContent>
        <TabsContent value="profit"><ProfitTab /></TabsContent>
        <TabsContent value="monthly"><MonthlyTab /></TabsContent>
      </Tabs>
    </div>
  );
}
