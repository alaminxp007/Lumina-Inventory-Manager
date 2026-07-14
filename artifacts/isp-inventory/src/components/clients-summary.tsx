import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Users, UserCheck, UserX, Receipt, Wallet, Banknote, Route } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { Client } from "@workspace/api-client-react";

function authFetch(url: string) {
  const token = localStorage.getItem("isp_token");
  return fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} }).then((r) => r.json());
}

function fmtCurrency(n: number) {
  return "৳" + n.toLocaleString();
}

function currentYM() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

type BillSummary = { unpaid: { count: number; total: number }; paid: { count: number; total: number } };
type CashProgress = {
  expected: number; collected: number; totalClients: number; collectedClients: number;
  routes: { route: string; expected: number; collected: number; totalClients: number; collectedClients: number }[];
};
type TrendPoint = { month: string; paid: number; unpaid: number; total: number };

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-foreground mb-1.5">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.fill }} />
          <span className="text-muted-foreground capitalize">{p.name}:</span>
          <span className="font-medium">{fmtCurrency(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

function MiniCard({
  icon: Icon, label, value, sub, from, to, loading,
}: { icon: any; label: string; value?: string | number; sub?: string; from: string; to: string; loading?: boolean }) {
  return (
    <div
      className="rounded-xl flex flex-col justify-between shadow-md relative overflow-hidden"
      style={{ background: `linear-gradient(to right, ${to}, ${from})`, padding: "10px 12px", minHeight: 0 }}
    >
      <div className="absolute inset-0 pointer-events-none"
        style={{ background: "linear-gradient(to bottom, rgba(255,255,255,.10) 0%, transparent 50%)" }} />
      <div className="flex items-center justify-between gap-2">
        <span style={{ fontSize: 10, letterSpacing: "0.08em" }} className="font-bold text-white/80 uppercase leading-none">{label}</span>
        <div className="h-6 w-6 rounded-lg flex items-center justify-center shrink-0" style={{ background: "rgba(255,255,255,.22)" }}>
          <Icon className="h-3.5 w-3.5 text-white" />
        </div>
      </div>
      <div className="mt-1.5">
        {loading ? (
          <div className="h-6 w-20 rounded animate-pulse" style={{ background: "rgba(255,255,255,.25)" }} />
        ) : (
          <p className="font-extrabold text-white leading-none" style={{ fontSize: 22, letterSpacing: "-0.02em" }}>{value ?? "—"}</p>
        )}
        {sub && <p className="font-medium mt-0.5 leading-none" style={{ fontSize: 10, color: "rgba(255,255,255,.70)" }}>{sub}</p>}
      </div>
    </div>
  );
}

export function ClientsSummary({ clients, loading }: { clients: Client[] | undefined; loading: boolean }) {
  const month = currentYM();

  const { data: billSummary } = useQuery<BillSummary>({
    queryKey: ["bills-summary", month],
    queryFn: () => authFetch(`/api/bills/summary?month=${month}`),
  });

  const { data: cashProgress } = useQuery<CashProgress>({
    queryKey: ["cash-collection-today-progress"],
    queryFn: () => authFetch("/api/cash-collection/today-progress"),
  });

  const { data: trend } = useQuery<TrendPoint[]>({
    queryKey: ["bills-trend"],
    queryFn: () => authFetch("/api/bills/trend?months=6"),
  });

  const total = clients?.length ?? 0;
  const active = (clients ?? []).filter((c) => c.status === "active").length;
  const inactive = total - active;

  const collectPct = cashProgress && cashProgress.expected > 0
    ? Math.round((cashProgress.collected / cashProgress.expected) * 100)
    : 0;

  return (
    <div className="space-y-4">
      {/* KPI row */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MiniCard
          icon={Users} label="Total Clients" value={loading ? undefined : total}
          sub={loading ? undefined : `${active} active · ${inactive} inactive`}
          from="#3b82f6" to="#1d4ed8" loading={loading}
        />
        <MiniCard
          icon={UserCheck} label="Active" value={loading ? undefined : active}
          sub="Currently connected" from="#10b981" to="#047857" loading={loading}
        />
        <MiniCard
          icon={Receipt} label={`This Month Bills`} value={billSummary ? fmtCurrency(billSummary.paid.total + billSummary.unpaid.total) : undefined}
          sub={billSummary ? `${billSummary.paid.count} paid · ${billSummary.unpaid.count} unpaid` : undefined}
          from="#8b5cf6" to="#6d28d9" loading={!billSummary}
        />
        <MiniCard
          icon={Wallet} label="Unpaid This Month" value={billSummary ? fmtCurrency(billSummary.unpaid.total) : undefined}
          sub={billSummary ? `${billSummary.unpaid.count} bills due` : undefined}
          from="#f97316" to="#c2410c" loading={!billSummary}
        />
      </div>

      {/* Cash collection progress + revenue trend */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-card border rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold flex items-center gap-1.5"><Banknote className="h-4 w-4 text-primary" />Today's Cash Collection</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Progress by route</p>
            </div>
            {cashProgress && (
              <span className="text-xs font-semibold tabular-nums text-primary">{collectPct}%</span>
            )}
          </div>
          {!cashProgress ? (
            <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-5 w-full" />)}</div>
          ) : cashProgress.totalClients === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">No cash-collection clients configured</p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-muted-foreground">Overall</span>
                <span className="font-medium tabular-nums">
                  {fmtCurrency(cashProgress.collected)} / {fmtCurrency(cashProgress.expected)}
                </span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden mb-3">
                <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${collectPct}%` }} />
              </div>
              {cashProgress.routes.slice(0, 5).map((r) => {
                const pct = r.expected > 0 ? Math.round((r.collected / r.expected) * 100) : 0;
                return (
                  <div key={r.route}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium flex items-center gap-1"><Route className="h-3 w-3 text-muted-foreground" />{r.route}</span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">{r.collectedClients}/{r.totalClients} · {pct}%</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full rounded-full bg-blue-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 bg-card border rounded-xl p-5 shadow-sm">
          <div className="mb-3">
            <h2 className="text-sm font-semibold">Revenue Trend</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Last 6 months — billed amount, paid vs unpaid</p>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={trend ?? []} margin={{ top: 0, right: 4, left: 0, bottom: 0 }} barGap={3}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} width={44}
                tickFormatter={(v) => `৳${v >= 1000 ? Math.round(v / 1000) + "k" : v}`} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: "hsl(var(--muted))", radius: 4 }} />
              <Bar dataKey="paid" name="Paid" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="unpaid" name="Unpaid" fill="#f97316" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
