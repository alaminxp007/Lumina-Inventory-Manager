import { useState, useMemo } from "react";
import { RoleBadge } from "@/components/role-badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useListEmployees, useListClients, useListAssignments } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Banknote, Search, Trash2, TrendingUp, Wallet,
  Smartphone, Building2, CalendarDays, User, Filter, Plus, AlertCircle,
} from "lucide-react";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
} from "recharts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// ── Types ─────────────────────────────────────────────────────────────────────

type PaymentMethod = "cash" | "bkash" | "nagad" | "bank";

interface Payment {
  id: number;
  clientId: number | null;
  walkinName: string | null;
  walkinPhone: string | null;
  employeeId: number;
  installDate: string;
  amount: number;
  discount: number;
  method: PaymentMethod;
  accountNumber: string | null;
  transactionId: string | null;
  notes: string | null;
  receivedById: number | null;
  createdAt: string;
}

type PayDialogState = {
  open: boolean;
  recipientName: string;
  clientId: number | null;
  walkinName: string;
  walkinPhone: string;
  employeeId: number;
  installDate: string;
  due: number;
  amount: string;
  discount: string;
  method: PaymentMethod;
  accountNumber: string;
  transactionId: string;
  notes: string;
  receivedById: number | null;
};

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

async function fetchPayments(): Promise<Payment[]> {
  const res = await authFetch("/api/payments");
  if (!res.ok) throw new Error("Failed to fetch payments");
  return res.json();
}

async function createPayment(data: {
  clientId?: number | null;
  walkinName?: string;
  walkinPhone?: string;
  employeeId: number;
  installDate: string;
  amount: number;
  discount?: number;
  method: PaymentMethod;
  accountNumber?: string;
  transactionId?: string;
  notes?: string;
  receivedById?: number | null;
}) {
  const token = localStorage.getItem("isp_token");
  const res = await fetch("/api/payments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(data),
    credentials: "include",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Request failed" }));
    throw err;
  }
  return res.json();
}

async function deletePayment(id: number) {
  const token = localStorage.getItem("isp_token");
  const res = await fetch(`/api/payments/${id}`, {
    method: "DELETE",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: "include",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Failed to delete" }));
    throw err;
  }
}

const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Cash", bkash: "bKash", nagad: "Nagad", bank: "Bank Transfer",
};

const METHOD_COLORS: Record<PaymentMethod, string> = {
  cash:  "bg-emerald-100 text-emerald-700 border-emerald-200",
  bkash: "bg-pink-100 text-pink-700 border-pink-200",
  nagad: "bg-orange-100 text-orange-700 border-orange-200",
  bank:  "bg-blue-100 text-blue-700 border-blue-200",
};

const METHOD_ICON: Record<PaymentMethod, React.ReactNode> = {
  cash:  <Banknote className="h-3.5 w-3.5" />,
  bkash: <Smartphone className="h-3.5 w-3.5" />,
  nagad: <Smartphone className="h-3.5 w-3.5" />,
  bank:  <Building2 className="h-3.5 w-3.5" />,
};

// ── Date range presets ────────────────────────────────────────────────────────

type DatePreset = "today" | "week" | "month" | "all";

function getPresetRange(preset: DatePreset): { from: string | null; to: string | null } {
  const now = new Date();
  const toStr = now.toISOString().slice(0, 10);
  if (preset === "today") {
    return { from: toStr, to: toStr };
  }
  if (preset === "week") {
    const from = new Date(now);
    from.setDate(now.getDate() - 6);
    return { from: from.toISOString().slice(0, 10), to: toStr };
  }
  if (preset === "month") {
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: from.toISOString().slice(0, 10), to: toStr };
  }
  return { from: null, to: null };
}

// ── Summary Card ─────────────────────────────────────────────────────────────

function SummaryCard({
  label, value, sub, color, icon,
}: {
  label: string; value: string; sub?: string;
  color: string; icon: React.ReactNode;
}) {
  return (
    <div className={`rounded-xl border p-4 flex items-start gap-3 ${color}`}>
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-bold tracking-tight">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// ── Group key helper ──────────────────────────────────────────────────────────

function recipientKey(clientId: number | null | undefined, walkinPhone: string | null | undefined, walkinName: string | null | undefined) {
  if (clientId) return `client:${clientId}`;
  return `walkin:${walkinPhone || walkinName || ""}`;
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function PaymentsPage() {
  const { user, can, isSuperAdmin } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ["/api/payments"],
    queryFn: fetchPayments,
  });
  const { data: employees = [] } = useListEmployees();
  const { data: clients = [] } = useListClients();
  const { data: assignments = [] } = useListAssignments({} as any);

  const empMap    = useMemo(() => new Map(employees.map((e) => [e.id, e.name])),    [employees]);
  const empRoleMap = useMemo(() => new Map(employees.map((e) => [e.id, (e as any).role as string | undefined])), [employees]);
  const clientMap = useMemo(() => new Map(clients.map((c) => [c.id, c.name])),      [clients]);
  const clientPppoeMap = useMemo(() => new Map(clients.map((c) => [c.id, (c as any).pppoeId as string | undefined])), [clients]);

  // ── Due calculations ──────────────────────────────────────────────────────
  // Total owed per recipient group (from assignments)
  const assignmentTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of assignments as any[]) {
      if (a.saleType !== "paid" || !a.amount) continue;
      const key = recipientKey(a.clientId ?? null, a.walkinPhone ?? null, a.walkinName ?? null);
      map.set(key, (map.get(key) ?? 0) + Number(a.amount));
    }
    return map;
  }, [assignments]);

  // Total paid per recipient group (from ALL payments, unfiltered)
  const paymentTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of payments) {
      const key = recipientKey(p.clientId, p.walkinPhone, p.walkinName);
      map.set(key, (map.get(key) ?? 0) + Number(p.amount ?? 0) + Number(p.discount ?? 0));
    }
    return map;
  }, [payments]);

  function getDue(clientId: number | null, walkinPhone: string | null, walkinName: string | null) {
    const key = recipientKey(clientId, walkinPhone, walkinName);
    const owed = assignmentTotals.get(key) ?? 0;
    const paid = paymentTotals.get(key) ?? 0;
    return Math.max(0, owed - paid);
  }

  // ── Filters ──────────────────────────────────────────────────────────────
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | "all">("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [payDialog, setPayDialog] = useState<PayDialogState | null>(null);

  const canDelete = can("payments", "delete");
  const canCreate = can("payments", "add");

  // ── Outstanding Dues (from assignments) ───────────────────────────────────
  const [dueSearch, setDueSearch] = useState("");

  const dueGroups = useMemo(() => {
    // Payment totals per group key (installDate|recipientKey|employeeId)
    const payByGroup = new Map<string, number>();
    for (const p of payments) {
      const rKey = p.clientId
        ? `client:${p.clientId}`
        : `walkin:${p.walkinName ?? ""}:${p.walkinPhone ?? ""}`;
      const gKey = `${p.installDate}|${rKey}|${p.employeeId}`;
      payByGroup.set(gKey, (payByGroup.get(gKey) ?? 0) + Number(p.amount ?? 0) + Number(p.discount ?? 0));
    }

    // Aggregate assignment totals per group (same key as assignments page)
    type DueGroup = {
      key: string; installDate: string;
      recipientName: string; recipientSub: string;
      employeeName: string; employeeRole: string | undefined; employeeId: number;
      clientId: number | null; walkinName: string; walkinPhone: string;
      isWalkin: boolean; total: number; paid: number; due: number;
    };
    const groupMap = new Map<string, DueGroup>();
    for (const a of assignments as any[]) {
      const isInternal = !a.clientId && (a.walkinName ?? "").startsWith("[Internal]");
      if (isInternal || a.saleType !== "paid" || !a.amount) continue;
      const iw = !a.clientId && !!a.walkinName;
      const rKey = iw ? `walkin:${a.walkinName}:${a.walkinPhone ?? ""}` : `client:${a.clientId}`;
      const gKey = `${a.installDate}|${rKey}|${a.employeeId}`;
      if (!groupMap.has(gKey)) {
        groupMap.set(gKey, {
          key: gKey, installDate: a.installDate ?? "",
          recipientName: a.client?.name ?? a.walkinName ?? "—",
          recipientSub: iw
            ? (a.walkinPhone ?? "")
            : ((a.client as any)?.pppoeId ?? a.client?.connectionId ?? ""),
          employeeName: a.employee?.name ?? "—",
          employeeRole: (a.employee as any)?.role as string | undefined,
          employeeId: a.employeeId,
          clientId: a.clientId ?? null,
          walkinName: a.walkinName ?? "", walkinPhone: a.walkinPhone ?? "",
          isWalkin: iw, total: 0, paid: payByGroup.get(gKey) ?? 0, due: 0,
        });
      }
      groupMap.get(gKey)!.total += Number(a.amount);
    }
    return Array.from(groupMap.values())
      .map((g) => ({ ...g, due: Math.max(0, g.total - g.paid) }))
      .filter((g) => g.due > 0)
      .sort((a, b) => b.due - a.due);
  }, [assignments, payments]);

  const totalOutstandingDue = useMemo(() =>
    dueGroups.reduce((s, g) => s + g.due, 0), [dueGroups]);

  // Fast lookup: groupKey → remaining due (for Received Payments tab)
  const dueGroupMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of dueGroups) map.set(g.key, g.due);
    return map;
  }, [dueGroups]);

  // All valid assignment group keys (including fully-paid ones) so we can
  // distinguish "✓ Paid" (due=0, group exists) from "—" (payment has no matching group)
  const allAssignmentGroupKeys = useMemo(() => {
    const set = new Set<string>();
    for (const a of assignments as any[]) {
      const isInternal = !a.clientId && (a.walkinName ?? "").startsWith("[Internal]");
      if (isInternal || a.saleType !== "paid" || !a.amount) continue;
      const iw = !a.clientId && !!a.walkinName;
      const rKey = iw ? `walkin:${a.walkinName}:${a.walkinPhone ?? ""}` : `client:${a.clientId}`;
      set.add(`${a.installDate}|${rKey}|${a.employeeId}`);
    }
    return set;
  }, [assignments]);

  const filteredDueGroups = useMemo(() => {
    if (!dueSearch) return dueGroups;
    const q = dueSearch.toLowerCase();
    return dueGroups.filter((g) =>
      g.recipientName.toLowerCase().includes(q) ||
      g.recipientSub.toLowerCase().includes(q) ||
      g.employeeName.toLowerCase().includes(q) ||
      g.installDate.includes(q)
    );
  }, [dueGroups, dueSearch]);

  // ── Mutations ────────────────────────────────────────────────────────────
  const deleteMut = useMutation({
    mutationFn: deletePayment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/payments"] });
      toast({ title: "Payment deleted" });
      setDeleteId(null);
    },
    onError: (e: any) => {
      toast({ title: e?.error || "Failed to delete", variant: "destructive" });
    },
  });

  const payCreate = useMutation({
    mutationFn: createPayment,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["/api/payments"] });
      qc.invalidateQueries({ queryKey: ["payments"] }); // also refresh assignments page
      const total = (vars.amount ?? 0) + (vars.discount ?? 0);
      toast({ title: `${fmtCurrency(total)} credited ✓` });
      setPayDialog(null);
    },
    onError: (e: any) => {
      toast({ title: e?.error || "Error saving payment", variant: "destructive" });
    },
  });

  // ── Filtering logic ───────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const range = datePreset === "all" && (customFrom || customTo)
      ? { from: customFrom || null, to: customTo || null }
      : getPresetRange(datePreset);

    return payments
      .filter((p) => {
        if (methodFilter !== "all" && p.method !== methodFilter) return false;
        if (range.from && p.installDate < range.from) return false;
        if (range.to   && p.installDate > range.to)   return false;
        if (search) {
          const q = search.toLowerCase();
          const recipientName = p.clientId
            ? (clientMap.get(p.clientId) ?? "")
            : (p.walkinName ?? "");
          const receiverName = p.receivedById ? (empMap.get(p.receivedById) ?? "") : "";
          if (
            !recipientName.toLowerCase().includes(q) &&
            !receiverName.toLowerCase().includes(q) &&
            !(p.accountNumber ?? "").toLowerCase().includes(q) &&
            !(p.transactionId ?? "").toLowerCase().includes(q) &&
            !(p.notes ?? "").toLowerCase().includes(q) &&
            !METHOD_LABEL[p.method].toLowerCase().includes(q)
          ) return false;
        }
        return true;
      })
      .sort((a, b) => b.id - a.id);
  }, [payments, methodFilter, datePreset, customFrom, customTo, search, clientMap, empMap]);

  // ── Summary stats from filtered ───────────────────────────────────────────
  const stats = useMemo(() => {
    let total = 0, cash = 0, bkash = 0, nagad = 0, bank = 0, discounts = 0;
    for (const p of filtered) {
      const amt  = Number(p.amount  ?? 0);
      const disc = Number(p.discount ?? 0);
      total    += amt + disc;
      discounts += disc;
      if (p.method === "cash")  cash  += amt;
      if (p.method === "bkash") bkash += amt;
      if (p.method === "nagad") nagad += amt;
      if (p.method === "bank")  bank  += amt;
    }
    return { total, cash, bkash, nagad, bank, discounts, count: filtered.length };
  }, [filtered]);

  // ── Preset buttons ────────────────────────────────────────────────────────
  const PRESETS: { key: DatePreset; label: string }[] = [
    { key: "today", label: "Today" },
    { key: "week",  label: "Last 7 days" },
    { key: "month", label: "This month" },
    { key: "all",   label: "All time" },
  ];

  const METHODS: { key: PaymentMethod | "all"; label: string }[] = [
    { key: "all",   label: "All methods" },
    { key: "cash",  label: "Cash" },
    { key: "bkash", label: "bKash" },
    { key: "nagad", label: "Nagad" },
    { key: "bank",  label: "Bank" },
  ];

  // ── Grid column template ──────────────────────────────────────────────────
  // Recipient | Date | Method | Amount | Due | Pay | [Delete]
  const gridCols = canDelete
    ? "grid-cols-[1fr_auto_auto_auto_auto_auto_auto]"
    : "grid-cols-[1fr_auto_auto_auto_auto_auto]";

  return (
    <div className="space-y-4">
      {/* Header + Tabs on same row */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Wallet className="h-6 w-6 text-emerald-600" />
            Payments
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">All received payments — filter by date or method</p>
        </div>
      </div>

      <Tabs defaultValue="received">
        <TabsList>
          <TabsTrigger value="received">Received Payments</TabsTrigger>
          <TabsTrigger value="dues" className="gap-1.5">
            Outstanding Dues
            {dueGroups.length > 0 && (
              <span className="ml-1 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">{dueGroups.length}</span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ── Outstanding Dues Tab ── */}
        <TabsContent value="dues" className="space-y-4 mt-4">
          {/* Summary + Chart */}
          {dueGroups.length > 0 ? (
            <div className="rounded-xl border bg-red-50 border-red-200 p-3 flex items-stretch gap-4">
              {/* Compact stats */}
              <div className="flex items-center gap-3 shrink-0">
                <AlertCircle className="h-5 w-5 text-red-500 shrink-0" />
                <div>
                  <p className="text-[11px] text-muted-foreground leading-none mb-1">Total Outstanding</p>
                  <p className="text-xl font-bold text-red-600 leading-none">{fmtCurrency(totalOutstandingDue)}</p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {dueGroups.length} group{dueGroups.length !== 1 ? "s" : ""} pending
                  </p>
                </div>
              </div>

              {/* Divider */}
              <div className="w-px bg-red-200 shrink-0" />

              {/* Donut chart + legend */}
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div style={{ width: 80, height: 80 }} className="shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={dueGroups.map((g) => ({ name: g.recipientName, value: g.due }))}
                        cx="50%" cy="50%"
                        innerRadius={22} outerRadius={36}
                        dataKey="value"
                        strokeWidth={0}
                      >
                        {dueGroups.map((_, i) => (
                          <Cell key={i} fill={["#ef4444", "#f97316", "#eab308", "#3b82f6"][i % 4]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v: number) => [fmtCurrency(v), "Due"]}
                        contentStyle={{ fontSize: 11, padding: "2px 8px" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                {/* Legend */}
                <div className="flex flex-col gap-1 min-w-0 max-w-[220px]">
                  {dueGroups.map((g, i) => (
                    <div key={g.key} className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ background: ["#ef4444", "#f97316", "#eab308", "#3b82f6"][i % 4] }}
                      />
                      <span className="text-[11px] text-muted-foreground truncate">{g.recipientName}</span>
                      <span className="text-[11px] font-medium text-red-600 ml-auto shrink-0">{fmtCurrency(g.due)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Divider */}
              <div className="w-px bg-red-200 shrink-0" />

              {/* Extra breakdown stats */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 flex-1 min-w-0 content-center">
                <div>
                  <p className="text-[11px] text-muted-foreground leading-none mb-1">Highest Due</p>
                  <p className="text-sm font-semibold text-red-600 leading-none">{fmtCurrency(dueGroups[0]?.due ?? 0)}</p>
                  <p className="text-[11px] text-muted-foreground mt-1 truncate">{dueGroups[0]?.recipientName}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground leading-none mb-1">Oldest Pending Since</p>
                  <p className="text-sm font-semibold leading-none">
                    {dueGroups.reduce((oldest, g) => (!oldest || g.installDate < oldest ? g.installDate : oldest), "")}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground leading-none mb-1">Avg Due / Group</p>
                  <p className="text-sm font-semibold leading-none">{fmtCurrency(totalOutstandingDue / dueGroups.length)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground leading-none mb-1">Employees Involved</p>
                  <p className="text-sm font-semibold leading-none">
                    {new Set(dueGroups.map((g) => g.employeeId)).size}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border bg-emerald-50 border-emerald-200 p-3 flex items-center gap-3">
              <TrendingUp className="h-5 w-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-semibold text-emerald-700">All dues cleared ✓</p>
                <p className="text-xs text-muted-foreground">কোনো বকেয়া নেই</p>
              </div>
            </div>
          )}

          {/* Search */}
          <div className="relative max-w-xs">
            <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
            <Input
              className="h-8 pl-9 text-xs"
              placeholder="Search name, employee..."
              value={dueSearch}
              onChange={(e) => setDueSearch(e.target.value)}
            />
          </div>

          {/* Dues table */}
          {(() => {
            const dueCols = canCreate
              ? "grid-cols-[1fr_auto_auto_auto_auto_auto_auto]"
              : "grid-cols-[1fr_auto_auto_auto_auto_auto]";
            return (
              <div className="rounded-xl border overflow-hidden">
                <div className={`grid ${dueCols} gap-2 px-4 py-2.5 bg-muted/60 border-b text-xs font-semibold text-muted-foreground`}>
                  <span>Recipient</span>
                  <span className="w-28 text-right">Employee</span>
                  <span className="w-24 text-right">Date</span>
                  <span className="w-24 text-right">Total</span>
                  <span className="w-20 text-right">Paid</span>
                  <span className="w-24 text-right">Due</span>
                  {canCreate && <span className="w-20" />}
                </div>

                {filteredDueGroups.length === 0 ? (
                  <div className="py-16 text-center text-sm text-muted-foreground">
                    {dueGroups.length === 0 ? "✓ No outstanding dues" : "No results found"}
                  </div>
                ) : (
                  <div className="divide-y max-h-[520px] overflow-y-auto">
                    {filteredDueGroups.map((g) => (
                      <div
                        key={g.key}
                        className={`grid ${dueCols} gap-2 px-4 py-3 items-center hover:bg-muted/30 transition-colors text-sm`}
                      >
                        {/* Recipient */}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <span className="font-medium truncate">{g.recipientName}</span>
                            {g.isWalkin ? (
                              <span className="text-[10px] bg-amber-100 text-amber-700 border border-amber-200 rounded px-1.5 shrink-0">Walk-in</span>
                            ) : (
                              <span className="text-[10px] bg-blue-100 text-blue-700 border border-blue-200 rounded px-1.5 shrink-0">Client</span>
                            )}
                          </div>
                          {g.recipientSub && (
                            <span className="text-xs text-muted-foreground block mt-0.5 ml-5 font-mono">{g.recipientSub}</span>
                          )}
                        </div>
                        {/* Employee */}
                        <div className="w-32 flex flex-col items-end gap-0.5">
                          <span className="text-xs text-muted-foreground truncate max-w-full">{g.employeeName}</span>
                          <RoleBadge role={g.employeeRole} />
                        </div>
                        {/* Date */}
                        <div className="w-24 text-right text-xs text-muted-foreground whitespace-nowrap">{fmtDate(g.installDate)}</div>
                        {/* Total */}
                        <div className="w-24 text-right text-sm font-medium">{fmtCurrency(g.total)}</div>
                        {/* Paid */}
                        <div className="w-20 text-right text-sm">
                          {g.paid > 0
                            ? <span className="text-emerald-600">{fmtCurrency(g.paid)}</span>
                            : <span className="text-muted-foreground">—</span>}
                        </div>
                        {/* Due */}
                        <div className="w-24 text-right">
                          <span className="font-semibold text-red-600">{fmtCurrency(g.due)}</span>
                        </div>
                        {/* Pay button */}
                        {canCreate && (
                          <div className="w-20 flex justify-end">
                            <Button
                              size="sm"
                              variant="default"
                              className="h-7 px-2 text-xs gap-1 bg-blue-600 hover:bg-blue-700"
                              onClick={() => setPayDialog({
                                open: true,
                                recipientName: g.recipientName,
                                clientId: g.clientId,
                                walkinName: g.walkinName,
                                walkinPhone: g.walkinPhone,
                                employeeId: g.employeeId,
                                installDate: g.installDate,
                                due: g.due,
                                amount: String(g.due),
                                discount: "",
                                method: "cash",
                                accountNumber: "",
                                transactionId: "",
                                notes: "",
                                receivedById: user?.id ?? null,
                              })}
                            >
                              <Banknote className="h-3 w-3" />
                              Pay
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Footer */}
                {filteredDueGroups.length > 0 && (
                  <div className={`grid ${dueCols} gap-2 px-4 py-2.5 bg-muted/40 border-t text-xs font-semibold`}>
                    <span className="text-muted-foreground">
                      {filteredDueGroups.length} group{filteredDueGroups.length !== 1 ? "s" : ""}
                    </span>
                    <span className="w-28" />
                    <span className="w-24 text-right text-muted-foreground">Total Due</span>
                    <span className="w-24" />
                    <span className="w-20" />
                    <span className="w-24 text-right text-red-600">
                      {fmtCurrency(filteredDueGroups.reduce((s, g) => s + g.due, 0))}
                    </span>
                    {canCreate && <span className="w-20" />}
                  </div>
                )}
              </div>
            );
          })()}
        </TabsContent>

        {/* ── Received Payments Tab ── */}
        <TabsContent value="received" className="space-y-4 mt-4">

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <SummaryCard
          label="Total collected"
          value={fmtCurrency(stats.total - stats.discounts)}
          sub={`${stats.count} transactions`}
          color="bg-emerald-50 border-emerald-200"
          icon={<TrendingUp className="h-4 w-4 text-emerald-600" />}
        />
        <SummaryCard
          label="Cash"
          value={fmtCurrency(stats.cash)}
          color="bg-green-50 border-green-200"
          icon={<Banknote className="h-4 w-4 text-green-600" />}
        />
        <SummaryCard
          label="bKash"
          value={fmtCurrency(stats.bkash)}
          color="bg-pink-50 border-pink-200"
          icon={<Smartphone className="h-4 w-4 text-pink-600" />}
        />
        <SummaryCard
          label="Nagad"
          value={fmtCurrency(stats.nagad)}
          color="bg-orange-50 border-orange-200"
          icon={<Smartphone className="h-4 w-4 text-orange-600" />}
        />
        <SummaryCard
          label="Bank Transfer"
          value={fmtCurrency(stats.bank)}
          color="bg-blue-50 border-blue-200"
          icon={<Building2 className="h-4 w-4 text-blue-600" />}
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground ml-1 shrink-0" />
          {PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => { setDatePreset(p.key); setCustomFrom(""); setCustomTo(""); }}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                datePreset === p.key
                  ? "bg-white shadow text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <Input type="date" className="h-8 text-xs w-36" value={customFrom}
            onChange={(e) => { setCustomFrom(e.target.value); setDatePreset("all"); }} />
          <span className="text-muted-foreground text-xs">–</span>
          <Input type="date" className="h-8 text-xs w-36" value={customTo}
            onChange={(e) => { setCustomTo(e.target.value); setDatePreset("all"); }} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
          <Filter className="h-3.5 w-3.5 text-muted-foreground ml-1 shrink-0" />
          {METHODS.map((m) => (
            <button
              key={m.key}
              onClick={() => setMethodFilter(m.key)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                methodFilter === m.key
                  ? "bg-white shadow text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
          <Input className="h-8 pl-9 text-xs" placeholder="Search name, notes, TXN ID..."
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border overflow-hidden">
        {/* Header */}
        <div className={`grid ${gridCols} gap-2 px-4 py-2.5 bg-muted/60 border-b text-xs font-semibold text-muted-foreground`}>
          <span>Recipient</span>
          <span className="w-24 text-right">Date</span>
          <span className="w-24 text-center">Method</span>
          <span className="w-24 text-right">Amount</span>
          <span className="w-24 text-right">Due</span>
          {canCreate && <span className="w-20" />}
          {canDelete && <span className="w-8" />}
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-sm text-muted-foreground">Loading payments...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">No payments found</div>
        ) : (
          <div className="divide-y scrollbar-thin overflow-y-auto max-h-[520px]">
            {filtered.map((p) => {
              const recipientName = p.clientId
                ? (clientMap.get(p.clientId) ?? `Client #${p.clientId}`)
                : (p.walkinName ?? "—");
              const isWalkin     = !p.clientId;
              const receiverName = p.receivedById ? (empMap.get(p.receivedById) ?? null) : null;
              const credited     = Number(p.amount ?? 0) + Number(p.discount ?? 0);
              const _pRKey = p.clientId ? `client:${p.clientId}` : `walkin:${p.walkinName ?? ""}:${p.walkinPhone ?? ""}`;
              const _pGKey = `${p.installDate}|${_pRKey}|${p.employeeId}`;
              const groupExists  = allAssignmentGroupKeys.has(_pGKey);
              const currentDue   = dueGroupMap.get(_pGKey) ?? 0;
              const pppoeId      = p.clientId ? clientPppoeMap.get(p.clientId) : undefined;

              return (
                <div
                  key={p.id}
                  className={`grid ${gridCols} gap-2 px-4 py-3 items-center hover:bg-muted/30 transition-colors text-sm`}
                >
                  {/* Recipient */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span className="font-medium truncate">{recipientName}</span>
                      {isWalkin && (
                        <span className="text-[10px] bg-amber-100 text-amber-700 border border-amber-200 rounded px-1.5 shrink-0">Walk-in</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                      {pppoeId && (
                        <span className="text-xs font-mono text-primary">{pppoeId}</span>
                      )}
                      {receiverName && (
                        <span className="text-xs text-muted-foreground inline-flex items-center gap-1 flex-wrap">
                          Received by: <span className="text-foreground">{receiverName}</span>
                          <RoleBadge role={p.receivedById ? empRoleMap.get(p.receivedById) : undefined} />
                        </span>
                      )}
                      {p.accountNumber && (
                        <span className="text-xs text-muted-foreground font-mono">{p.accountNumber}</span>
                      )}
                      {p.transactionId && (
                        <span className="text-xs text-muted-foreground font-mono">TXN: {p.transactionId}</span>
                      )}
                      {p.notes && (
                        <span className="text-xs text-muted-foreground italic truncate max-w-[200px]">{p.notes}</span>
                      )}
                    </div>
                  </div>

                  {/* Date */}
                  <div className="w-24 text-right text-xs text-muted-foreground whitespace-nowrap">
                    {fmtDate(p.installDate)}
                  </div>

                  {/* Method badge */}
                  <div className="w-24 flex justify-center">
                    <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${METHOD_COLORS[p.method]}`}>
                      {METHOD_ICON[p.method]}
                      {METHOD_LABEL[p.method]}
                    </span>
                  </div>

                  {/* Amount */}
                  <div className="w-24 text-right">
                    <div className="font-semibold text-emerald-700">{fmtCurrency(Number(p.amount ?? 0))}</div>
                    {(Number(p.discount ?? 0)) > 0 && (
                      <div className="text-[11px] text-muted-foreground">
                        +{fmtCurrency(Number(p.discount))} disc · {fmtCurrency(credited)}
                      </div>
                    )}
                  </div>

                  {/* Due */}
                  <div className="w-24 text-right">
                    {currentDue > 0 ? (
                      <span className="text-sm font-semibold text-red-600">{fmtCurrency(currentDue)}</span>
                    ) : groupExists ? (
                      <span className="text-xs text-emerald-600 font-medium">✓ Paid</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </div>

                  {/* Pay button */}
                  {canCreate && (
                    <div className="w-20 flex justify-end">
                      <Button
                        size="sm"
                        variant={currentDue > 0 ? "default" : "outline"}
                        className="h-7 px-2 text-xs gap-1"
                        onClick={() => setPayDialog({
                          open: true,
                          recipientName,
                          clientId: p.clientId,
                          walkinName: p.walkinName ?? "",
                          walkinPhone: p.walkinPhone ?? "",
                          employeeId: p.employeeId,
                          // Use the payment's installDate so any new payment
                          // targets the same group key and reduces the same due
                          installDate: p.installDate,
                          due: currentDue,
                          amount: currentDue > 0 ? String(currentDue) : "",
                          discount: "",
                          method: "cash",
                          accountNumber: "",
                          transactionId: "",
                          notes: "",
                          receivedById: user?.id ?? null,
                        })}
                      >
                        <Plus className="h-3 w-3" />
                        {currentDue > 0 ? "Pay" : "Add"}
                      </Button>
                    </div>
                  )}

                  {/* Delete */}
                  {canDelete && (
                    <div className="w-8 flex justify-end">
                      <button
                        onClick={() => setDeleteId(p.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Footer total */}
        {filtered.length > 0 && (
          <div className={`grid ${gridCols} gap-2 px-4 py-2.5 bg-muted/40 border-t text-xs font-semibold`}>
            <span className="text-muted-foreground">{filtered.length} transactions</span>
            <span className="w-24" />
            <span className="w-24 text-center text-muted-foreground">Total</span>
            <span className="w-24 text-right text-emerald-700">{fmtCurrency(stats.total - stats.discounts)}</span>
            <span className="w-24" />
            {canCreate && <span className="w-20" />}
            {canDelete && <span className="w-8" />}
          </div>
        )}
      </div>

        </TabsContent>
      </Tabs>

      {/* ── Payment Dialog ── */}
      <Dialog open={!!payDialog?.open} onOpenChange={(open) => !open && setPayDialog(null)}>
        <DialogContent className="max-w-md flex flex-col max-h-[92vh]">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-emerald-600" />
              Payment নেওয়া
            </DialogTitle>
          </DialogHeader>
          {payDialog && (() => {
            const amt = Number(payDialog.amount) || 0;
            const disc = Number(payDialog.discount) || 0;
            const totalCredited = amt + disc;
            const newDue = Math.max(0, payDialog.due - totalCredited);
            const isFullyPaid = newDue === 0 && totalCredited > 0;
            const needsAcctFields = payDialog.method !== "cash";
            const canSave = (amt > 0 || disc > 0) &&
              (!needsAcctFields || !amt || payDialog.accountNumber.trim().length > 0) &&
              !!payDialog.receivedById;

            return (
              <div className="space-y-4 overflow-y-auto flex-1 pr-1">
                {/* Recipient & due */}
                <div className="bg-muted/30 rounded-lg px-4 py-3 text-sm space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Recipient</span>
                    <span className="font-medium">{payDialog.recipientName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Remaining due</span>
                    <span className={`font-semibold ${payDialog.due > 0 ? "text-red-600" : "text-emerald-600"}`}>
                      {payDialog.due > 0 ? fmtCurrency(payDialog.due) : "✓ No due"}
                    </span>
                  </div>
                </div>

                {/* Amount */}
                <div className="space-y-1.5">
                  <Label>Amount *</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">৳</span>
                    <Input
                      type="number" min={1} step={1} className="pl-8"
                      value={payDialog.amount}
                      onChange={(e) => setPayDialog((d) => d ? { ...d, amount: e.target.value } : d)}
                      placeholder="0"
                    />
                  </div>
                  {payDialog.due > 0 && (
                    <button type="button" className="text-xs text-blue-600 hover:underline"
                      onClick={() => setPayDialog((d) => d ? { ...d, amount: String(payDialog.due) } : d)}>
                      Full due ({fmtCurrency(payDialog.due)})
                    </button>
                  )}
                </div>

                {/* Discount — super_admin only */}
                {isSuperAdmin && (
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-1.5">
                      Discount
                      <span className="text-[10px] font-normal text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">Super Admin</span>
                    </Label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">৳</span>
                      <Input
                        type="number" min={0} step={1} className="pl-8"
                        value={payDialog.discount}
                        onChange={(e) => setPayDialog((d) => d ? { ...d, discount: e.target.value } : d)}
                        placeholder="0"
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">Discount + Amount একসাথে due থেকে কাটা হবে</p>
                  </div>
                )}

                {/* Payment Method */}
                <div className="space-y-1.5">
                  <Label>Payment Method *</Label>
                  <div className="grid grid-cols-4 gap-2">
                    {(["cash", "bkash", "nagad", "bank"] as PaymentMethod[]).map((m) => (
                      <button key={m} type="button"
                        onClick={() => setPayDialog((d) => d ? { ...d, method: m, accountNumber: "", transactionId: "" } : d)}
                        className={`py-2 rounded-lg border text-xs font-medium transition-colors ${
                          payDialog.method === m
                            ? "bg-blue-50 border-blue-400 text-blue-700"
                            : "border-border text-muted-foreground hover:bg-muted"
                        }`}>
                        {METHOD_LABEL[m]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Account + TXN (non-cash) */}
                {needsAcctFields && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label>Account Number *</Label>
                      <Input
                        placeholder={payDialog.method === "bank" ? "Bank account / routing number" : `${METHOD_LABEL[payDialog.method]} account number`}
                        value={payDialog.accountNumber}
                        onChange={(e) => setPayDialog((d) => d ? { ...d, accountNumber: e.target.value } : d)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Transaction ID (optional)</Label>
                      <Input
                        placeholder="TXN / reference number"
                        value={payDialog.transactionId}
                        onChange={(e) => setPayDialog((d) => d ? { ...d, transactionId: e.target.value } : d)}
                      />
                    </div>
                  </div>
                )}

                {/* Received by */}
                <div className="space-y-1.5">
                  <Label>Received by <span className="text-destructive">*</span></Label>
                  <Select
                    value={payDialog.receivedById != null ? String(payDialog.receivedById) : ""}
                    onValueChange={(v) => setPayDialog((d) => d ? { ...d, receivedById: v ? Number(v) : null } : d)}
                  >
                    <SelectTrigger className="h-8 text-sm">
                      <SelectValue placeholder="কে payment নিয়েছে..." />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((emp) => (
                        <SelectItem key={emp.id} value={String(emp.id)}>
                          {emp.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Date */}
                <div className="space-y-1.5">
                  <Label>Payment Date *</Label>
                  <Input
                    type="date"
                    value={payDialog.installDate}
                    onChange={(e) => setPayDialog((d) => d ? { ...d, installDate: e.target.value } : d)}
                    className="h-9"
                  />
                </div>

                {/* Notes */}
                <div className="space-y-1.5">
                  <Label>Notes (optional)</Label>
                  <Textarea rows={2} placeholder="বিশেষ কোনো তথ্য..."
                    value={payDialog.notes}
                    onChange={(e) => setPayDialog((d) => d ? { ...d, notes: e.target.value } : d)}
                  />
                </div>

                {/* Summary */}
                {(amt > 0 || disc > 0) && (
                  <div className={`rounded-lg border px-4 py-3 text-sm space-y-1.5 ${isFullyPaid ? "bg-emerald-50 border-emerald-200" : "bg-blue-50 border-blue-200"}`}>
                    <p className={`text-xs font-semibold mb-1 ${isFullyPaid ? "text-emerald-700" : "text-blue-700"}`}>
                      Payment Summary
                    </p>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Cash / Transfer amount</span>
                      <span className="font-medium">{fmtCurrency(amt)}</span>
                    </div>
                    {disc > 0 && (
                      <div className="flex justify-between text-xs">
                        <span className="text-amber-700">Discount</span>
                        <span className="font-medium text-amber-700">+ {fmtCurrency(disc)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-xs border-t pt-1.5 mt-0.5">
                      <span className="font-medium">Total credited</span>
                      <span className="font-semibold">{fmtCurrency(totalCredited)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Due after this payment</span>
                      <span className={`font-semibold ${isFullyPaid ? "text-emerald-600" : "text-red-600"}`}>
                        {isFullyPaid ? "✓ Fully Paid" : fmtCurrency(newDue)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
          <DialogFooter className="shrink-0">
            <Button variant="outline" onClick={() => setPayDialog(null)}>Cancel</Button>
            <Button
              disabled={payCreate.isPending || !payDialog || (() => {
                if (!payDialog) return true;
                const a = Number(payDialog.amount) || 0;
                const d = Number(payDialog.discount) || 0;
                if (a <= 0 && d <= 0) return true;
                if (a > 0 && payDialog.method !== "cash" && !payDialog.accountNumber.trim()) return true;
                if (!payDialog.receivedById) return true;
                return false;
              })()}
              onClick={async () => {
                if (!payDialog) return;
                const amt  = Number(payDialog.amount) || 0;
                const disc = Number(payDialog.discount) || 0;
                await payCreate.mutateAsync({
                  clientId: payDialog.clientId,
                  walkinName: payDialog.walkinName || undefined,
                  walkinPhone: payDialog.walkinPhone || undefined,
                  employeeId: payDialog.employeeId,
                  installDate: payDialog.installDate,
                  amount: amt,
                  discount: disc > 0 ? disc : undefined,
                  method: payDialog.method,
                  accountNumber: payDialog.accountNumber.trim() || undefined,
                  transactionId: payDialog.transactionId.trim() || undefined,
                  notes: payDialog.notes || undefined,
                  receivedById: payDialog.receivedById ?? undefined,
                });
              }}
            >
              {payCreate.isPending ? "Saving..." : "Save Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete payment?</AlertDialogTitle>
            <AlertDialogDescription>
              এই payment record মুছে যাবে। এই action undo করা যাবে না।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteId !== null && deleteMut.mutate(deleteId)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
