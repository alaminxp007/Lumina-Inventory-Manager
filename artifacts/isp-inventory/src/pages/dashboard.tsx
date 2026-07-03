import { Link } from "wouter";
import {
  useGetDashboardStats,
  useGetMonthlyInstalls,
  useGetRecentAssignments,
  useGetProductStatusBreakdown,
} from "@workspace/api-client-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  Package, Users, UserCheck, Boxes, AlertTriangle,
  CheckCircle, ArrowRightLeft, Gift, TrendingUp,
  User, ShoppingCart, Warehouse,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_COLORS: Record<string, string> = {
  in_stock: "#22c55e",
  assigned: "#3b82f6",
  sold: "#f59e0b",
  damaged: "#ef4444",
};

function fmtCurrency(n: number) {
  return "৳" + n.toLocaleString();
}

function StatCard({
  label, value, icon: Icon, color, sub,
}: {
  label: string;
  value?: string | number;
  icon: any;
  color: string;
  sub?: string;
}) {
  return (
    <div className="bg-card border rounded-lg p-4 flex items-center gap-4">
      <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div className="min-w-0">
        {value === undefined ? (
          <Skeleton className="h-7 w-16 mb-1" />
        ) : (
          <p className="text-2xl font-bold truncate">{value}</p>
        )}
        <p className="text-xs text-muted-foreground">{label}</p>
        {sub && <p className="text-[10px] text-muted-foreground/70 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: stats } = useGetDashboardStats();
  const { data: monthly } = useGetMonthlyInstalls();
  const { data: recentAssignments } = useGetRecentAssignments();
  const { data: statusBreakdown } = useGetProductStatusBreakdown();

  const pieData = (statusBreakdown ?? []).map((s) => ({
    name: s.status.replace("_", " "),
    value: s.count,
    fill: STATUS_COLORS[s.status] ?? "#6b7280",
  }));

  const statsAny = stats as any;
  const totalRevenue: number = statsAny?.totalRevenue ?? 0;
  const walkinAssignments: number = statsAny?.walkinAssignments ?? 0;
  const lowStock: { subCategory: string; parentCategory: string; count: number }[] = statsAny?.lowStock ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground text-sm">System overview and activity</p>
      </div>

      {/* Revenue highlight */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-1 bg-gradient-to-br from-blue-600 to-blue-700 rounded-lg p-5 text-white">
          <div className="flex items-center gap-2 mb-3 opacity-80">
            <TrendingUp className="h-4 w-4" />
            <span className="text-sm font-medium">Total Revenue</span>
          </div>
          {totalRevenue === undefined ? (
            <Skeleton className="h-9 w-28 bg-white/20" />
          ) : (
            <p className="text-3xl font-bold">{fmtCurrency(totalRevenue)}</p>
          )}
          <p className="text-xs opacity-70 mt-1">From paid assignments</p>
        </div>

        <div className="bg-card border rounded-lg p-5 flex items-center gap-4">
          <div className="h-11 w-11 rounded-lg bg-indigo-100 flex items-center justify-center shrink-0">
            <ArrowRightLeft className="h-5 w-5 text-indigo-600" />
          </div>
          <div>
            {stats === undefined ? <Skeleton className="h-7 w-12 mb-1" /> : (
              <p className="text-2xl font-bold">{stats.paidAssignments + stats.freeAssignments}</p>
            )}
            <p className="text-xs text-muted-foreground">Total Assignments</p>
            <p className="text-[10px] text-muted-foreground/70 mt-0.5">
              {stats ? `${stats.paidAssignments} paid · ${stats.freeAssignments} free` : ""}
            </p>
          </div>
        </div>

        <div className="bg-card border rounded-lg p-5 flex items-center gap-4">
          <div className="h-11 w-11 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
            <Warehouse className="h-5 w-5 text-amber-600" />
          </div>
          <div>
            {stats === undefined ? <Skeleton className="h-7 w-12 mb-1" /> : (
              <p className="text-2xl font-bold">{stats.inStock}</p>
            )}
            <p className="text-xs text-muted-foreground">In Stock</p>
            <p className="text-[10px] text-muted-foreground/70 mt-0.5">
              {stats ? `${stats.assigned} assigned · ${stats.damaged} damaged` : ""}
            </p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Products" value={stats?.totalProducts} icon={Package} color="bg-blue-500" />
        <StatCard label="Total Clients" value={stats?.totalClients} icon={Users} color="bg-purple-500"
          sub={stats ? `${stats.activeClients} active` : undefined} />
        <StatCard label="Walk-in Sales" value={walkinAssignments || (stats ? 0 : undefined)} icon={User} color="bg-amber-500"
          sub="No registered client" />
        <StatCard label="Free Installs" value={stats?.freeAssignments} icon={Gift} color="bg-pink-500" />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Monthly Installs */}
        <div className="lg:col-span-2 bg-card border rounded-lg p-4">
          <h2 className="text-sm font-semibold mb-4">Monthly Installs (Last 12 Months)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={monthly ?? []} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }}
                cursor={{ fill: "hsl(var(--muted))" }}
              />
              <Bar dataKey="paid" name="Paid" fill="#3b82f6" radius={[3, 3, 0, 0]} />
              <Bar dataKey="free" name="Free" fill="#22c55e" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="inline-block w-3 h-3 rounded-sm bg-blue-500" /> Paid</span>
            <span className="flex items-center gap-1"><span className="inline-block w-3 h-3 rounded-sm bg-green-500" /> Free</span>
          </div>
        </div>

        {/* Right column: Pie + Low Stock */}
        <div className="space-y-4">
          {/* Product Status Pie */}
          <div className="bg-card border rounded-lg p-4">
            <h2 className="text-sm font-semibold mb-2">Product Status</h2>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={35} outerRadius={60} paddingAngle={3}>
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} />
                  <Legend iconType="circle" iconSize={7} formatter={(v) => <span className="text-[11px] capitalize">{v}</span>} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[160px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
            )}
          </div>

          {/* Low stock alert */}
          {lowStock.length > 0 && (
            <div className="bg-card border rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <h2 className="text-sm font-semibold">Low Stock Categories</h2>
              </div>
              <div className="space-y-2">
                {lowStock.map((item) => (
                  <div key={item.subCategory} className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground truncate">
                      {item.parentCategory ? `${item.parentCategory} › ${item.subCategory}` : item.subCategory}
                    </span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      item.count <= 2 ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                    }`}>
                      {item.count} left
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Assignments */}
      <div className="bg-card border rounded-lg">
        <div className="px-4 py-3 border-b flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent Assignments</h2>
          <Link href="/assignments">
            <span className="text-xs text-primary hover:underline cursor-pointer">View all →</span>
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-muted-foreground text-xs bg-muted/20">
                <th className="text-left px-4 py-2 font-medium">Product</th>
                <th className="text-left px-4 py-2 font-medium">Recipient</th>
                <th className="text-left px-4 py-2 font-medium">Assigned By</th>
                <th className="text-left px-4 py-2 font-medium">Amount</th>
                <th className="text-left px-4 py-2 font-medium">Date</th>
                <th className="text-left px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {(recentAssignments ?? []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-muted-foreground">
                    <ShoppingCart className="h-7 w-7 mx-auto mb-2 opacity-30" />
                    No assignments yet
                  </td>
                </tr>
              ) : (
                (recentAssignments ?? []).map((a) => {
                  const aAny = a as any;
                  const isWalkin = !a.clientId && !!aAny.walkinName;
                  const recipientName = a.client?.name ?? aAny.walkinName ?? "—";
                  const recipientSub = isWalkin ? aAny.walkinPhone : a.client?.connectionId;
                  return (
                    <tr key={a.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{a.product?.name ?? "—"}</div>
                        <div className="text-xs text-muted-foreground">{a.product?.subCategory}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          {isWalkin
                            ? <User className="h-3 w-3 text-amber-500 shrink-0" />
                            : <Users className="h-3 w-3 text-blue-500 shrink-0" />}
                          <div>
                            <div className="font-medium">{recipientName}</div>
                            {recipientSub && <div className="text-xs text-muted-foreground">{recipientSub}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">{a.employee?.name ?? "—"}</td>
                      <td className="px-4 py-2.5 font-medium">
                        {a.saleType === "free"
                          ? <span className="text-emerald-600 text-xs font-semibold">FREE</span>
                          : a.amount != null ? fmtCurrency(Number(a.amount)) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground text-xs">{a.installDate}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant={a.status === "active" ? "outline" : "secondary"} className="text-xs">
                          {a.status}
                        </Badge>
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
