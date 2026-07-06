import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useListEmployees, useListClients } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Banknote, Search, Trash2, TrendingUp, Wallet,
  Smartphone, Building2, CalendarDays, User, Filter,
} from "lucide-react";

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

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function PaymentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ["/api/payments"],
    queryFn: fetchPayments,
  });
  const { data: employees = [] } = useListEmployees();
  const { data: clients = [] } = useListClients();

  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e.name])), [employees]);
  const clientMap = useMemo(() => new Map(clients.map((c) => [c.id, c.name])), [clients]);

  // ── Filters ──────────────────────────────────────────────────────────────
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | "all">("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const canDelete = user?.role === "super_admin" || user?.role === "admin";

  // ── Delete ────────────────────────────────────────────────────────────────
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

  // ── Filtering logic ───────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const range = datePreset === "all" && (customFrom || customTo)
      ? { from: customFrom || null, to: customTo || null }
      : getPresetRange(datePreset);

    return payments
      .filter((p) => {
        // method
        if (methodFilter !== "all" && p.method !== methodFilter) return false;
        // date
        if (range.from && p.installDate < range.from) return false;
        if (range.to   && p.installDate > range.to)   return false;
        // search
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

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Wallet className="h-6 w-6 text-emerald-600" />
          Payments
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">All received payments — filter by date or method</p>
      </div>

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
        {/* Date presets */}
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

        {/* Custom date range */}
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            className="h-8 text-xs w-36"
            value={customFrom}
            onChange={(e) => { setCustomFrom(e.target.value); setDatePreset("all"); }}
            placeholder="From"
          />
          <span className="text-muted-foreground text-xs">–</span>
          <Input
            type="date"
            className="h-8 text-xs w-36"
            value={customTo}
            onChange={(e) => { setCustomTo(e.target.value); setDatePreset("all"); }}
            placeholder="To"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        {/* Method filter */}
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

        {/* Search */}
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
          <Input
            className="h-8 pl-9 text-xs"
            placeholder="Search name, notes, TXN ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-2 px-4 py-2.5 bg-muted/60 border-b text-xs font-semibold text-muted-foreground">
          <span>Recipient</span>
          <span className="w-28 text-right">Date</span>
          <span className="w-24 text-center">Method</span>
          <span className="w-28 text-right">Amount</span>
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
              const isWalkin = !p.clientId;
              const receiverName = p.receivedById ? (empMap.get(p.receivedById) ?? null) : null;
              const credited = p.amount + (p.discount ?? 0);

              return (
                <div
                  key={p.id}
                  className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-2 px-4 py-3 items-center hover:bg-muted/30 transition-colors text-sm"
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
                      {receiverName && (
                        <span className="text-xs text-muted-foreground">Received by: <span className="text-foreground">{receiverName}</span></span>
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
                  <div className="w-28 text-right text-xs text-muted-foreground whitespace-nowrap">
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
                  <div className="w-28 text-right">
                    <div className="font-semibold text-emerald-700">{fmtCurrency(p.amount)}</div>
                    {(p.discount ?? 0) > 0 && (
                      <div className="text-[11px] text-muted-foreground">
                        +{fmtCurrency(p.discount)} disc · Total {fmtCurrency(credited)}
                      </div>
                    )}
                  </div>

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
          <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-2 px-4 py-2.5 bg-muted/40 border-t text-xs font-semibold">
            <span className="text-muted-foreground">{filtered.length} transactions</span>
            <span className="w-28" />
            <span className="w-24 text-center text-muted-foreground">Total</span>
            <span className="w-28 text-right text-emerald-700">{fmtCurrency(stats.total - stats.discounts)}</span>
            {canDelete && <span className="w-8" />}
          </div>
        )}
      </div>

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
