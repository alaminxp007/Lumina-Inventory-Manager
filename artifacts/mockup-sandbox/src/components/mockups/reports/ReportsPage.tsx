import { useState } from "react";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Download, BarChart2, CreditCard, TrendingUp, FileText,
  Package, Users, AlertCircle, CheckCircle2, Activity
} from "lucide-react";

// ── Mock Data ─────────────────────────────────────────────────────────────────

const monthlyData = [
  { month: "Jan", paid: 42000, due: 8000, installs: 12, profit: 18000 },
  { month: "Feb", paid: 38000, due: 6500, installs: 9,  profit: 15200 },
  { month: "Mar", paid: 51000, due: 9200, installs: 15, profit: 22400 },
  { month: "Apr", paid: 46000, due: 7800, installs: 11, profit: 19600 },
  { month: "May", paid: 59000, due: 11000, installs: 18, profit: 26800 },
  { month: "Jun", paid: 53000, due: 8400, installs: 14, profit: 23100 },
  { month: "Jul", paid: 67000, due: 12500, installs: 21, profit: 31200 },
];

const inventoryData = [
  { category: "Router",      total: 120, assigned: 98, inStock: 18, damaged: 4 },
  { category: "Switch",      total: 85,  assigned: 72, inStock: 11, damaged: 2 },
  { category: "Fiber Cable", total: 200, assigned: 165,inStock: 30, damaged: 5 },
  { category: "ONU/ONT",     total: 95,  assigned: 88, inStock: 5,  damaged: 2 },
  { category: "Splitter",    total: 60,  assigned: 52, inStock: 7,  damaged: 1 },
  { category: "Patch Panel", total: 40,  assigned: 34, inStock: 5,  damaged: 1 },
];

const productStatusPie = [
  { name: "Assigned",  value: 509, color: "#3b82f6" },
  { name: "In Stock",  value: 76,  color: "#22c55e" },
  { name: "Damaged",   value: 15,  color: "#ef4444" },
  { name: "Sold",      value: 42,  color: "#f59e0b" },
];

const paymentRows = [
  { client: "Rahim Telecom",    month: "July 2026", amount: 4500,  status: "paid",    date: "2026-07-01" },
  { client: "NetBD Ltd.",       month: "July 2026", amount: 3200,  status: "due",     date: "—" },
  { client: "Dhaka Fiber Co.",  month: "July 2026", amount: 6800,  status: "paid",    date: "2026-07-03" },
  { client: "BD Connect",       month: "July 2026", amount: 2100,  status: "due",     date: "—" },
  { client: "SpeedNet",         month: "July 2026", amount: 5400,  status: "paid",    date: "2026-07-05" },
  { client: "LinkBD",           month: "June 2026", amount: 3900,  status: "paid",    date: "2026-06-28" },
  { client: "ProNet Services",  month: "June 2026", amount: 7200,  status: "paid",    date: "2026-06-25" },
  { client: "CityNet",          month: "June 2026", amount: 1800,  status: "due",     date: "—" },
];

const profitData = [
  { month: "Jan", revenue: 42000, cost: 24000, profit: 18000 },
  { month: "Feb", revenue: 38000, cost: 22800, profit: 15200 },
  { month: "Mar", revenue: 51000, cost: 28600, profit: 22400 },
  { month: "Apr", revenue: 46000, cost: 26400, profit: 19600 },
  { month: "May", revenue: 59000, cost: 32200, profit: 26800 },
  { month: "Jun", revenue: 53000, cost: 29900, profit: 23100 },
  { month: "Jul", revenue: 67000, cost: 35800, profit: 31200 },
];

// ── CSV Helper ────────────────────────────────────────────────────────────────
function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ── Stat Card ─────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, sub, color }: {
  icon: React.ElementType; label: string; value: string; sub?: string; color: string;
}) {
  return (
    <Card>
      <CardContent className="pt-5 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className={`p-2.5 rounded-xl ${color}`}>
            <Icon className="w-5 h-5 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Tabs ──────────────────────────────────────────────────────────────────────
const TABS = [
  { id: "inventory", label: "Inventory Report", icon: Package },
  { id: "payment",   label: "Due / Paid Report", icon: CreditCard },
  { id: "profit",    label: "Profit Report",     icon: TrendingUp },
  { id: "monthly",   label: "Monthly Statement", icon: FileText },
];

// ── Main Component ────────────────────────────────────────────────────────────
export function ReportsPage() {
  const [active, setActive] = useState("inventory");

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside className="w-56 border-r border-border bg-sidebar flex flex-col py-4 px-3 shrink-0">
        <div className="flex items-center gap-2 px-2 mb-6">
          <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
            <Activity className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="font-semibold text-sidebar-foreground text-sm">Lumina</span>
        </div>
        <nav className="flex flex-col gap-0.5 text-sm">
          {["Dashboard","Inventory","Assignments","Payments","Clients","Agents"].map(item => (
            <div key={item} className="px-3 py-2 rounded-lg text-sidebar-foreground/60 hover:bg-sidebar-accent cursor-pointer">
              {item}
            </div>
          ))}
          <div className="px-3 py-2 rounded-lg bg-primary text-primary-foreground font-medium cursor-pointer flex items-center gap-2">
            <BarChart2 className="w-4 h-4" /> Reports
          </div>
        </nav>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="border-b border-border px-6 py-4 bg-background flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Reports</h1>
            <p className="text-sm text-muted-foreground">Analytics & downloadable statements</p>
          </div>
          <Badge variant="outline" className="text-xs">July 2026</Badge>
        </header>

        {/* Tab Bar */}
        <div className="border-b border-border bg-background px-6 flex gap-1 pt-2">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const isActive = active === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActive(tab.id)}
                className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors border-b-2 -mb-px
                  ${isActive
                    ? "border-primary text-primary bg-primary/5"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"}`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {active === "inventory" && <InventoryTab />}
          {active === "payment"   && <PaymentTab />}
          {active === "profit"    && <ProfitTab />}
          {active === "monthly"   && <MonthlyTab />}
        </div>
      </main>
    </div>
  );
}

// ── Inventory Tab ─────────────────────────────────────────────────────────────
function InventoryTab() {
  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard icon={Package}      label="Total Products"   value="600"  sub="across all categories" color="bg-blue-500" />
        <StatCard icon={CheckCircle2} label="Assigned"         value="509"  sub="84.8% utilisation"     color="bg-emerald-500" />
        <StatCard icon={Activity}     label="In Stock"         value="76"   sub="ready to deploy"        color="bg-violet-500" />
        <StatCard icon={AlertCircle}  label="Damaged / Sold"   value="57"   sub="needs attention"        color="bg-red-500" />
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* Bar chart */}
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-semibold">Stock by Category</CardTitle>
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
              onClick={() => downloadCSV("inventory_report.csv",
                ["Category","Total","Assigned","In Stock","Damaged"],
                inventoryData.map(r => [r.category, r.total, r.assigned, r.inStock, r.damaged]))}>
              <Download className="w-3 h-3" /> CSV
            </Button>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={inventoryData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="assigned" name="Assigned" fill="#3b82f6" radius={[3,3,0,0]} />
                <Bar dataKey="inStock"  name="In Stock" fill="#22c55e" radius={[3,3,0,0]} />
                <Bar dataKey="damaged"  name="Damaged"  fill="#ef4444" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Pie chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Overall Status Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={productStatusPie} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                  paddingAngle={3} dataKey="value" label={({ name, percent }) => `${name} ${(percent*100).toFixed(0)}%`}
                  labelLine={false}>
                  {productStatusPie.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold">Full Inventory Table</CardTitle>
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
            onClick={() => downloadCSV("full_inventory.csv",
              ["Category","Total","Assigned","In Stock","Damaged","Utilisation %"],
              inventoryData.map(r => [r.category, r.total, r.assigned, r.inStock, r.damaged,
                ((r.assigned/r.total)*100).toFixed(1)+"%"]))}>
            <Download className="w-3 h-3" /> Download CSV
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {["Category","Total","Assigned","In Stock","Damaged","Utilisation"].map(h => (
                  <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {inventoryData.map((row, i) => (
                <tr key={i} className="border-t border-border hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2.5 font-medium">{row.category}</td>
                  <td className="px-4 py-2.5">{row.total}</td>
                  <td className="px-4 py-2.5 text-blue-600 font-medium">{row.assigned}</td>
                  <td className="px-4 py-2.5 text-emerald-600 font-medium">{row.inStock}</td>
                  <td className="px-4 py-2.5 text-red-500">{row.damaged}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-blue-500 rounded-full"
                          style={{ width: `${(row.assigned/row.total)*100}%` }} />
                      </div>
                      <span className="text-xs text-muted-foreground w-10 text-right">
                        {((row.assigned/row.total)*100).toFixed(0)}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Payment Tab ───────────────────────────────────────────────────────────────
function PaymentTab() {
  const totalPaid = paymentRows.filter(r => r.status === "paid").reduce((s, r) => s + r.amount, 0);
  const totalDue  = paymentRows.filter(r => r.status === "due").reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-4">
        <StatCard icon={CheckCircle2} label="Total Paid"    value={`৳${totalPaid.toLocaleString()}`} sub={`${paymentRows.filter(r=>r.status==="paid").length} clients`} color="bg-emerald-500" />
        <StatCard icon={AlertCircle}  label="Total Due"     value={`৳${totalDue.toLocaleString()}`}  sub={`${paymentRows.filter(r=>r.status==="due").length} clients`}  color="bg-red-500" />
        <StatCard icon={TrendingUp}   label="Collection %"  value={`${((totalPaid/(totalPaid+totalDue))*100).toFixed(1)}%`} sub="July 2026" color="bg-blue-500" />
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* Paid vs Due bar */}
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-semibold">Paid vs Due — Last 7 Months</CardTitle>
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
              onClick={() => downloadCSV("payment_report.csv",
                ["Month","Paid (৳)","Due (৳)"],
                monthlyData.map(r => [r.month, r.paid, r.due]))}>
              <Download className="w-3 h-3" /> CSV
            </Button>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => `৳${v.toLocaleString()}`} />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="paid" name="Paid"    fill="#22c55e" radius={[3,3,0,0]} />
                <Bar dataKey="due"  name="Due"     fill="#f87171" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Pie paid/due */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Current Month Status</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={[
                  { name: "Paid", value: totalPaid, color: "#22c55e" },
                  { name: "Due",  value: totalDue,  color: "#f87171" },
                ]} cx="50%" cy="50%" innerRadius={60} outerRadius={88}
                  paddingAngle={4} dataKey="value"
                  label={({ name, value }) => `${name}: ৳${(value/1000).toFixed(1)}k`}>
                  {[{ color: "#22c55e" }, { color: "#f87171" }].map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => `৳${v.toLocaleString()}`} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold">Payment Records</CardTitle>
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
            onClick={() => downloadCSV("payment_records.csv",
              ["Client","Month","Amount","Status","Date"],
              paymentRows.map(r => [r.client, r.month, r.amount, r.status, r.date]))}>
            <Download className="w-3 h-3" /> Download CSV
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {["Client","Month","Amount","Status","Date"].map(h => (
                  <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paymentRows.map((row, i) => (
                <tr key={i} className="border-t border-border hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2.5 font-medium">{row.client}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{row.month}</td>
                  <td className="px-4 py-2.5 font-semibold">৳{row.amount.toLocaleString()}</td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium
                      ${row.status === "paid"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-red-50 text-red-600 border border-red-200"}`}>
                      {row.status === "paid" ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                      {row.status === "paid" ? "Paid" : "Due"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">{row.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Profit Tab ────────────────────────────────────────────────────────────────
function ProfitTab() {
  const totalProfit  = profitData.reduce((s, r) => s + r.profit, 0);
  const totalRevenue = profitData.reduce((s, r) => s + r.revenue, 0);
  const totalCost    = profitData.reduce((s, r) => s + r.cost, 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-4">
        <StatCard icon={TrendingUp}   label="Total Revenue" value={`৳${(totalRevenue/1000).toFixed(0)}k`} sub="Jan–Jul 2026" color="bg-blue-500" />
        <StatCard icon={Activity}     label="Total Cost"    value={`৳${(totalCost/1000).toFixed(0)}k`}    sub="operational" color="bg-orange-500" />
        <StatCard icon={CheckCircle2} label="Net Profit"    value={`৳${(totalProfit/1000).toFixed(0)}k`}  sub={`${((totalProfit/totalRevenue)*100).toFixed(1)}% margin`} color="bg-emerald-500" />
      </div>

      {/* Area chart */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold">Revenue vs Cost vs Profit</CardTitle>
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
            onClick={() => downloadCSV("profit_report.csv",
              ["Month","Revenue (৳)","Cost (৳)","Profit (৳)","Margin %"],
              profitData.map(r => [r.month, r.revenue, r.cost, r.profit,
                ((r.profit/r.revenue)*100).toFixed(1)+"%"]))}>
            <Download className="w-3 h-3" /> CSV
          </Button>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={profitData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => `৳${v.toLocaleString()}`} />
              <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#3b82f6" fill="#eff6ff" strokeWidth={2} />
              <Area type="monotone" dataKey="cost"    name="Cost"    stroke="#f97316" fill="#fff7ed" strokeWidth={2} />
              <Area type="monotone" dataKey="profit"  name="Profit"  stroke="#22c55e" fill="url(#gr)" strokeWidth={2.5} />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold">Monthly Profit Breakdown</CardTitle>
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
            onClick={() => downloadCSV("profit_breakdown.csv",
              ["Month","Revenue","Cost","Profit","Margin"],
              profitData.map(r => [r.month, r.revenue, r.cost, r.profit,
                ((r.profit/r.revenue)*100).toFixed(1)+"%"]))}>
            <Download className="w-3 h-3" /> Download CSV
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {["Month","Revenue","Cost","Profit","Margin"].map(h => (
                  <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {profitData.map((row, i) => (
                <tr key={i} className="border-t border-border hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2.5 font-medium">{row.month} 2026</td>
                  <td className="px-4 py-2.5 text-blue-600">৳{row.revenue.toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-orange-500">৳{row.cost.toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-emerald-600 font-semibold">৳{row.profit.toLocaleString()}</td>
                  <td className="px-4 py-2.5">
                    <span className="text-xs font-medium text-emerald-600">
                      {((row.profit/row.revenue)*100).toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Monthly Statement Tab ─────────────────────────────────────────────────────
function MonthlyTab() {
  const [selectedMonth, setSelectedMonth] = useState("Jul");
  const row = monthlyData.find(r => r.month === selectedMonth) ?? monthlyData[monthlyData.length - 1];

  return (
    <div className="space-y-5">
      {/* Month picker */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Select month:</span>
        <div className="flex gap-1">
          {monthlyData.map(r => (
            <button key={r.month}
              onClick={() => setSelectedMonth(r.month)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors
                ${r.month === selectedMonth
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/70"}`}>
              {r.month}
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" className="ml-auto h-7 text-xs gap-1"
          onClick={() => downloadCSV(`statement_${selectedMonth}_2026.csv`,
            ["Metric","Value"],
            [["Month", `${selectedMonth} 2026`],
             ["Total Revenue", `৳${row.paid}`],
             ["Pending Due", `৳${row.due}`],
             ["Net Profit", `৳${row.profit}`],
             ["New Installs", row.installs],
             ["Collection Rate", `${((row.paid/(row.paid+row.due))*100).toFixed(1)}%`]])}>
          <Download className="w-3 h-3" /> Download Statement
        </Button>
      </div>

      {/* Statement card */}
      <Card className="border-2">
        <CardHeader className="border-b border-border bg-muted/30">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
                  <Activity className="w-3.5 h-3.5 text-primary-foreground" />
                </div>
                <span className="font-bold text-base">Lumina Inventory Manager</span>
              </div>
              <p className="text-sm text-muted-foreground">Monthly Statement — {selectedMonth} 2026</p>
            </div>
            <Badge className="bg-emerald-100 text-emerald-700 border border-emerald-200">Finalised</Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-5 space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "Total Revenue",    value: `৳${row.paid.toLocaleString()}`,   color: "text-blue-600" },
              { label: "Pending Due",      value: `৳${row.due.toLocaleString()}`,    color: "text-red-500" },
              { label: "Net Profit",       value: `৳${row.profit.toLocaleString()}`, color: "text-emerald-600" },
              { label: "New Installs",     value: `${row.installs} clients`,         color: "text-foreground" },
              { label: "Collection Rate",  value: `${((row.paid/(row.paid+row.due))*100).toFixed(1)}%`, color: "text-foreground" },
              { label: "Profit Margin",    value: `${((row.profit/row.paid)*100).toFixed(1)}%`, color: "text-emerald-600" },
            ].map(({ label, value, color }) => (
              <div key={label} className="border border-border rounded-xl p-3.5">
                <p className="text-xs text-muted-foreground mb-1">{label}</p>
                <p className={`text-xl font-bold ${color}`}>{value}</p>
              </div>
            ))}
          </div>

          {/* Mini chart */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">7-Month Trend</p>
            <ResponsiveContainer width="100%" height={140}>
              <LineChart data={monthlyData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => `৳${v.toLocaleString()}`} />
                <Line type="monotone" dataKey="paid"   name="Revenue" stroke="#3b82f6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="profit" name="Profit"  stroke="#22c55e" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="due"    name="Due"     stroke="#f87171" strokeWidth={1.5} dot={false} strokeDasharray="4 3" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="flex justify-end pt-1">
            <Button size="sm" className="gap-1.5 text-xs"
              onClick={() => downloadCSV(`statement_${selectedMonth}_2026.csv`,
                ["Metric","Value"],
                [["Month",`${selectedMonth} 2026`],["Revenue",`৳${row.paid}`],
                 ["Due",`৳${row.due}`],["Profit",`৳${row.profit}`],
                 ["Installs",row.installs]])}>
              <Download className="w-3.5 h-3.5" /> Export Statement CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* All months overview */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold">All Months Overview</CardTitle>
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
            onClick={() => downloadCSV("monthly_statements_all.csv",
              ["Month","Revenue (৳)","Due (৳)","Profit (৳)","Installs","Collection %"],
              monthlyData.map(r => [r.month+" 2026", r.paid, r.due, r.profit, r.installs,
                ((r.paid/(r.paid+r.due))*100).toFixed(1)+"%"]))}>
            <Download className="w-3 h-3" /> All Months CSV
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {["Month","Revenue","Due","Profit","Installs","Collection %"].map(h => (
                  <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {monthlyData.map((row, i) => (
                <tr key={i}
                  className={`border-t border-border transition-colors cursor-pointer
                    ${row.month === selectedMonth ? "bg-primary/5" : "hover:bg-muted/30"}`}
                  onClick={() => setSelectedMonth(row.month)}>
                  <td className="px-4 py-2.5 font-medium">{row.month} 2026</td>
                  <td className="px-4 py-2.5 text-blue-600">৳{row.paid.toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-red-500">৳{row.due.toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-emerald-600 font-semibold">৳{row.profit.toLocaleString()}</td>
                  <td className="px-4 py-2.5">{row.installs}</td>
                  <td className="px-4 py-2.5 text-xs">{((row.paid/(row.paid+row.due))*100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
