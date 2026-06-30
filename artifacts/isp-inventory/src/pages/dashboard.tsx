import { Link } from "wouter";
import {
  useGetDashboardStats,
  useGetMonthlyInstalls,
  useGetRecentAssignments,
  useGetProductStatusBreakdown,
} from "@workspace/api-client-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Package, Users, UserCheck, Boxes, AlertTriangle, CheckCircle, ArrowRightLeft, Gift } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_COLORS: Record<string, string> = {
  in_stock: "#22c55e",
  assigned: "#3b82f6",
  sold: "#f59e0b",
  damaged: "#ef4444",
};

function StatCard({ label, value, icon: Icon, color }: { label: string; value?: number; icon: any; color: string }) {
  return (
    <div className="bg-card border rounded-lg p-4 flex items-center gap-4">
      <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${color}`}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        {value === undefined ? <Skeleton className="h-7 w-12 mb-1" /> : (
          <p className="text-2xl font-bold">{value}</p>
        )}
        <p className="text-xs text-muted-foreground">{label}</p>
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground text-sm">System overview and activity</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Products" value={stats?.totalProducts} icon={Package} color="bg-blue-500" />
        <StatCard label="In Stock" value={stats?.inStock} icon={Boxes} color="bg-green-500" />
        <StatCard label="Assigned" value={stats?.assigned} icon={CheckCircle} color="bg-indigo-500" />
        <StatCard label="Damaged" value={stats?.damaged} icon={AlertTriangle} color="bg-red-500" />
        <StatCard label="Total Clients" value={stats?.totalClients} icon={Users} color="bg-purple-500" />
        <StatCard label="Active Clients" value={stats?.activeClients} icon={UserCheck} color="bg-teal-500" />
        <StatCard label="Paid Installs" value={stats?.paidAssignments} icon={ArrowRightLeft} color="bg-amber-500" />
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

        {/* Product Status Pie */}
        <div className="bg-card border rounded-lg p-4">
          <h2 className="text-sm font-semibold mb-4">Product Status</h2>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3}>
                  {pieData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} />
                <Legend iconType="circle" iconSize={8} formatter={(v) => <span className="text-xs capitalize">{v}</span>} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
          )}
        </div>
      </div>

      {/* Recent Assignments */}
      <div className="bg-card border rounded-lg">
        <div className="px-4 py-3 border-b flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent Assignments</h2>
          <Link href="/assignments">
            <span className="text-xs text-primary hover:underline cursor-pointer">View all</span>
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-muted-foreground text-xs">
                <th className="text-left px-4 py-2 font-medium">Product</th>
                <th className="text-left px-4 py-2 font-medium">Client</th>
                <th className="text-left px-4 py-2 font-medium">Assigned By</th>
                <th className="text-left px-4 py-2 font-medium">Type</th>
                <th className="text-left px-4 py-2 font-medium">Date</th>
                <th className="text-left px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {(recentAssignments ?? []).length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-muted-foreground">No assignments yet</td></tr>
              ) : (
                (recentAssignments ?? []).map((a) => (
                  <tr key={a.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{a.product?.name ?? "-"}</div>
                      <div className="text-xs text-muted-foreground">{a.product?.subCategory}</div>
                    </td>
                    <td className="px-4 py-2.5">{a.client?.name ?? "-"}</td>
                    <td className="px-4 py-2.5">{a.employee?.name ?? "-"}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={a.saleType === "paid" ? "default" : "secondary"} className="text-xs">
                        {a.saleType}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{a.installDate}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={a.status === "active" ? "outline" : "secondary"} className="text-xs">
                        {a.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
