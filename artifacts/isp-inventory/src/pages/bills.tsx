import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { RefreshCw, CheckCircle2, RotateCcw, Trash2, Receipt, AlertCircle, TrendingDown, TrendingUp } from "lucide-react";

type Bill = {
  id: number; clientId: number; billingMonth: string; amount: number;
  status: "unpaid" | "paid"; paidAt: string | null; paidByName: string | null;
  paymentMethod: string | null; transactionId: string | null; notes: string | null;
  clientName: string | null; clientCode: string | null; clientPhone: string | null; clientPackage: string | null;
  createdAt: string;
};

function authFetch(url: string, opts: RequestInit = {}) {
  const token = localStorage.getItem("isp_token");
  return fetch(url, { ...opts, headers: { ...(opts.headers ?? {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
}

function monthLabel(m: string) {
  const [y, mo] = m.split("-");
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${months[Number(mo) - 1]} ${y}`;
}

function currentYM() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

// Generate last 12 months for filter
function recentMonths(n = 12) {
  const result: string[] = [];
  const d = new Date();
  for (let i = 0; i < n; i++) {
    result.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    d.setMonth(d.getMonth() - 1);
  }
  return result;
}

export default function BillsPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [monthFilter, setMonthFilter] = useState(currentYM());
  const [statusFilter, setStatusFilter] = useState<"all" | "unpaid" | "paid">("all");
  const [payDialog, setPayDialog] = useState<Bill | null>(null);
  const [payForm, setPayForm] = useState({ method: "cash", transactionId: "", notes: "" });
  const [generateMonth, setGenerateMonth] = useState(currentYM());

  const canPay = can("payments", "add");
  const canEdit = can("payments", "edit");

  const qKey = ["bills", monthFilter, statusFilter];

  const { data, isLoading } = useQuery<Bill[]>({
    queryKey: qKey,
    queryFn: () => {
      const params = new URLSearchParams({ month: monthFilter });
      if (statusFilter !== "all") params.set("status", statusFilter);
      return authFetch(`/api/bills?${params}`).then((r) => r.json()).then((d) => Array.isArray(d) ? d : []);
    },
  });

  const { data: summary } = useQuery<{ unpaid: { count: number; total: number }; paid: { count: number; total: number } }>({
    queryKey: ["bills-summary"],
    queryFn: () => authFetch("/api/bills/summary").then((r) => r.json()),
  });

  function invalidate() {
    qc.invalidateQueries({ queryKey: ["bills"] });
    qc.invalidateQueries({ queryKey: ["bills-summary"] });
  }

  const generateMut = useMutation({
    mutationFn: (month: string) =>
      authFetch("/api/bills/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ month }) }).then((r) => r.json()),
    onSuccess: (d) => {
      invalidate();
      toast({ title: d.generated > 0 ? `${d.generated} bills generated for ${monthLabel(d.month)}` : `Bills already up to date for ${monthLabel(d.month)}` });
    },
    onError: () => toast({ title: "Error", description: "Could not generate bills", variant: "destructive" }),
  });

  const payMut = useMutation({
    mutationFn: ({ id, body }: { id: number; body: object }) =>
      authFetch(`/api/bills/${id}/pay`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      }),
    onSuccess: () => { invalidate(); setPayDialog(null); toast({ title: "Bill marked as paid ✓" }); },
    onError: () => toast({ title: "Error", description: "Could not mark as paid", variant: "destructive" }),
  });

  const unpayMut = useMutation({
    mutationFn: (id: number) =>
      authFetch(`/api/bills/${id}/unpay`, { method: "PATCH" }).then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      }),
    onSuccess: () => { invalidate(); toast({ title: "Bill reverted to unpaid" }); },
    onError: () => toast({ title: "Error", description: "Could not revert bill", variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) =>
      authFetch(`/api/bills/${id}`, { method: "DELETE" }).then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      }),
    onSuccess: () => { invalidate(); toast({ title: "Bill deleted" }); },
    onError: () => toast({ title: "Error", description: "Could not delete bill", variant: "destructive" }),
  });

  const bills = Array.isArray(data) ? data : [];
  const unpaidTotal = bills.filter((b) => b.status === "unpaid").reduce((s, b) => s + b.amount, 0);
  const paidTotal = bills.filter((b) => b.status === "paid").reduce((s, b) => s + b.amount, 0);
  const months = recentMonths();

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            Monthly Bills
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Track and collect monthly internet bills from clients.</p>
        </div>
        {canPay && (
          <div className="flex items-center gap-2">
            <Select value={generateMonth} onValueChange={setGenerateMonth}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                {months.map((m) => <SelectItem key={m} value={m}>{monthLabel(m)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="sm" onClick={() => generateMut.mutate(generateMonth)} disabled={generateMut.isPending}>
              <RefreshCw className={`h-4 w-4 mr-1.5 ${generateMut.isPending ? "animate-spin" : ""}`} />
              Generate Bills
            </Button>
          </div>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4">
        <div className="border rounded-lg p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <AlertCircle className="h-4 w-4 text-amber-500" />
            Unpaid (all time)
          </div>
          <div className="text-2xl font-bold text-amber-600">৳ {(summary?.unpaid.total ?? 0).toLocaleString()}</div>
          <div className="text-xs text-muted-foreground">{summary?.unpaid.count ?? 0} bills outstanding</div>
        </div>
        <div className="border rounded-lg p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            Collected this month
          </div>
          <div className="text-2xl font-bold text-emerald-600">৳ {paidTotal.toLocaleString()}</div>
          <div className="text-xs text-muted-foreground">{bills.filter((b) => b.status === "paid").length} bills paid</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <Select value={monthFilter} onValueChange={(v) => setMonthFilter(v)}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            {months.map((m) => <SelectItem key={m} value={m}>{monthLabel(m)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="unpaid">Unpaid</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground ml-auto">
          {bills.length} bills — Unpaid: <span className="text-amber-600 font-medium">৳{unpaidTotal.toLocaleString()}</span>
        </span>
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Client</th>
              <th className="text-left px-4 py-3 font-medium">Package</th>
              <th className="text-right px-4 py-3 font-medium">Amount</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              <th className="text-left px-4 py-3 font-medium">Paid Info</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="px-4 py-3" colSpan={6}><Skeleton className="h-4 w-full" /></td>
                </tr>
              ))
            ) : bills.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                  <Receipt className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  No bills for {monthLabel(monthFilter)}.
                  {canPay && <div className="text-xs mt-1">Click "Generate Bills" to create bills for this month.</div>}
                </td>
              </tr>
            ) : (
              bills.map((b) => (
                <tr key={b.id} className={`border-b last:border-0 hover:bg-muted/30 ${b.status === "unpaid" ? "bg-amber-50/40" : ""}`}>
                  <td className="px-4 py-3">
                    <div className="font-medium">{b.clientName ?? `Client #${b.clientId}`}</div>
                    <div className="text-xs text-muted-foreground">{b.clientCode ?? ""} {b.clientPhone ? `· ${b.clientPhone}` : ""}</div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">{b.clientPackage ?? "—"}</td>
                  <td className="px-4 py-3 text-right font-mono font-medium">৳{b.amount.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    {b.status === "unpaid"
                      ? <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50 gap-1"><AlertCircle className="h-3 w-3" />Unpaid</Badge>
                      : <Badge variant="outline" className="text-emerald-600 border-emerald-200 bg-emerald-50 gap-1"><CheckCircle2 className="h-3 w-3" />Paid</Badge>
                    }
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {b.status === "paid" ? (
                      <div>
                        <div>{b.paidByName ?? "—"}</div>
                        <div>{b.paymentMethod} {b.paidAt ? `· ${new Date(b.paidAt).toLocaleDateString("en-GB")}` : ""}</div>
                        {b.transactionId && <div className="font-mono">{b.transactionId}</div>}
                      </div>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {b.status === "unpaid" && canPay && (
                        <Button size="sm" variant="outline" className="text-emerald-600 border-emerald-200 hover:bg-emerald-50 h-7 text-xs"
                          onClick={() => { setPayDialog(b); setPayForm({ method: "cash", transactionId: "", notes: "" }); }}>
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />Pay
                        </Button>
                      )}
                      {b.status === "paid" && canEdit && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-muted-foreground"
                          onClick={() => unpayMut.mutate(b.id)} title="Revert to unpaid">
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {canEdit && (
                        <Button size="sm" variant="ghost" className="h-7 text-destructive"
                          onClick={() => deleteMut.mutate(b.id)} title="Delete bill">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pay Dialog */}
      <Dialog open={payDialog !== null} onOpenChange={(open) => !open && setPayDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Mark as Paid</DialogTitle>
          </DialogHeader>
          {payDialog && (
            <div className="space-y-4 pt-1">
              <div className="rounded-lg bg-muted/50 p-3 text-sm space-y-0.5">
                <div className="font-medium">{payDialog.clientName}</div>
                <div className="text-muted-foreground">{monthLabel(payDialog.billingMonth)} — <span className="font-mono">৳{payDialog.amount.toLocaleString()}</span></div>
              </div>
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select value={payForm.method} onValueChange={(v) => setPayForm({ ...payForm, method: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="bkash">bKash</SelectItem>
                    <SelectItem value="nagad">Nagad</SelectItem>
                    <SelectItem value="bank">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {payForm.method !== "cash" && (
                <div className="space-y-1.5">
                  <Label>Transaction ID</Label>
                  <Input value={payForm.transactionId} onChange={(e) => setPayForm({ ...payForm, transactionId: e.target.value })} placeholder="e.g. TX123456" />
                </div>
              )}
              <div className="space-y-1.5">
                <Label>Notes (optional)</Label>
                <Input value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} placeholder="Any remarks" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayDialog(null)}>Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => payDialog && payMut.mutate({ id: payDialog.id, body: { method: payForm.method, transactionId: payForm.transactionId || null, notes: payForm.notes || null } })}
              disabled={payMut.isPending}
            >
              {payMut.isPending ? "Saving…" : "Confirm Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
