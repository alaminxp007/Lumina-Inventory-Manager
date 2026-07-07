import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Handshake,
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  Wallet,
  TrendingUp,
  Users,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  ShoppingBag,
} from "lucide-react";

const API = import.meta.env.VITE_API_URL ?? "";

function fmt(n: number) {
  return "৳" + n.toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function currentPeriod() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

function periodLabel(p: string) {
  // Handle both YYYY-MM and YYYY-MM-DD formats
  if (!p) return p;
  const date = new Date(p.length === 7 ? p + "-01" : p);
  if (isNaN(date.getTime())) return p;
  return p.length === 7
    ? date.toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

type Agent = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  type: "employee" | "external";
  employeeId: number | null;
  commissionType: "percent" | "fixed";
  commissionValue: number;
  notes: string | null;
  status: "active" | "inactive";
  createdAt: string;
  salesCount: number;
  totalSales: number;
  totalCommission: number;
  totalPaid: number;
  totalDue: number;
};

type AgentSale = {
  id: number;
  amount: number;
  commission: number;
  installDate: string;
  clientId: number | null;
  walkinName: string | null;
  walkinPhone: string | null;
};

type AgentPayment = {
  id: number;
  agentId: number;
  period: string;
  salesAmount: number;
  commissionAmount: number;
  method: string;
  notes: string | null;
  paidAt: string | null;
  createdAt: string;
};

type AgentDetail = Agent & { sales: AgentSale[]; payments: AgentPayment[] };

const EMPTY_FORM = {
  name: "",
  phone: "",
  email: "",
  type: "external" as "employee" | "external",
  commissionType: "percent" as "percent" | "fixed",
  commissionValue: "",
  notes: "",
  status: "active" as "active" | "inactive",
};

export default function AgentsPage() {
  const { token } = useAuth();
  const { toast } = useToast();

  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [editAgent, setEditAgent] = useState<Agent | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [payAgent, setPayAgent] = useState<Agent | null>(null);
  const [detail, setDetail] = useState<AgentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [payForm, setPayForm] = useState({
    period: currentPeriod(),
    commissionAmount: "",
    method: "cash",
    payDate: new Date().toISOString().slice(0, 10),
    accountNumber: "",
    transactionId: "",
    notes: "",
  });
  const [paying, setPaying] = useState(false);

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [expandDetail, setExpandDetail] = useState<AgentDetail | null>(null);
  const [expandLoading, setExpandLoading] = useState(false);

  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const fetchAgents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/agents`, { headers });
      if (!res.ok) throw new Error("Failed");
      setAgents(await res.json());
    } catch {
      toast({ title: "Error", description: "Could not load agents", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchAgents(); }, [fetchAgents]);

  async function fetchDetail(id: number) {
    const res = await fetch(`${API}/api/agents/${id}`, { headers });
    if (!res.ok) throw new Error("Failed");
    return res.json() as Promise<AgentDetail>;
  }

  async function handleExpand(agent: Agent) {
    if (expandedId === agent.id) {
      setExpandedId(null);
      setExpandDetail(null);
      return;
    }
    setExpandedId(agent.id);
    setExpandLoading(true);
    try {
      const d = await fetchDetail(agent.id);
      setExpandDetail(d);
    } catch {
      toast({ title: "Error", description: "Could not load detail", variant: "destructive" });
    } finally {
      setExpandLoading(false);
    }
  }

  function openAdd() {
    setForm(EMPTY_FORM);
    setAddOpen(true);
  }

  function openEdit(a: Agent) {
    setForm({
      name: a.name,
      phone: a.phone ?? "",
      email: a.email ?? "",
      type: a.type,
      commissionType: a.commissionType,
      commissionValue: String(a.commissionValue),
      notes: a.notes ?? "",
      status: a.status,
    });
    setEditAgent(a);
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast({ title: "Error", description: "Name is required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const body = {
        name: form.name.trim(),
        phone: form.phone || null,
        email: form.email || null,
        type: form.type,
        commissionType: form.commissionType,
        commissionValue: Number(form.commissionValue) || 0,
        notes: form.notes || null,
        status: form.status,
      };
      const url = editAgent ? `${API}/api/agents/${editAgent.id}` : `${API}/api/agents`;
      const method = editAgent ? "PATCH" : "POST";
      const res = await fetch(url, { method, headers, body: JSON.stringify(body) });
      if (!res.ok) throw new Error("Failed");
      toast({ title: editAgent ? "Agent updated" : "Agent added" });
      setAddOpen(false);
      setEditAgent(null);
      await fetchAgents();
    } catch {
      toast({ title: "Error", description: "Could not save agent", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(a: Agent) {
    if (!confirm(`"${a.name}" কে delete করবেন?`)) return;
    try {
      await fetch(`${API}/api/agents/${a.id}`, { method: "DELETE", headers });
      toast({ title: "Deleted" });
      await fetchAgents();
    } catch {
      toast({ title: "Error", description: "Could not delete", variant: "destructive" });
    }
  }

  async function openPay(a: Agent) {
    setPayAgent(a);
    setDetailLoading(true);
    setPayForm({ period: currentPeriod(), commissionAmount: String(a.totalDue), method: "cash", payDate: new Date().toISOString().slice(0, 10), accountNumber: "", transactionId: "", notes: "" });
    try {
      const d = await fetchDetail(a.id);
      setDetail(d);
      setPayForm((prev) => ({ ...prev, commissionAmount: String(d.totalDue) }));
    } catch {
      toast({ title: "Error", description: "Could not load detail", variant: "destructive" });
    } finally {
      setDetailLoading(false);
    }
  }

  async function handlePay() {
    if (!payAgent) return;
    const amt = Number(payForm.commissionAmount);
    if (!amt || amt <= 0) {
      toast({ title: "Error", description: "Valid amount required", variant: "destructive" });
      return;
    }
    setPaying(true);
    try {
      const res = await fetch(`${API}/api/agent-payments`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          agentId: payAgent.id,
          period: payForm.period,
          salesAmount: detail?.totalSales ?? 0,
          commissionAmount: amt,
          method: payForm.method,
          paidAt: payForm.payDate || new Date().toISOString().slice(0, 10),
          accountNumber: payForm.accountNumber || null,
          transactionId: payForm.transactionId || null,
          notes: payForm.notes || null,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Commission paid", description: `${payAgent.name} — ${fmt(amt)}` });
      setPayAgent(null);
      setDetail(null);
      await fetchAgents();
      if (expandedId === payAgent.id) {
        const d = await fetchDetail(payAgent.id);
        setExpandDetail(d);
      }
    } catch {
      toast({ title: "Error", description: "Could not record payment", variant: "destructive" });
    } finally {
      setPaying(false);
    }
  }

  async function handleDeletePayment(paymentId: number) {
    if (!confirm("এই payment record মুছবেন?")) return;
    try {
      await fetch(`${API}/api/agent-payments/${paymentId}`, { method: "DELETE", headers });
      toast({ title: "Payment deleted" });
      await fetchAgents();
      if (expandedId !== null) {
        const d = await fetchDetail(expandedId);
        setExpandDetail(d);
      }
    } catch {
      toast({ title: "Error", description: "Could not delete payment", variant: "destructive" });
    }
  }

  const totalDue = agents.reduce((s, a) => s + a.totalDue, 0);
  const totalPaid = agents.reduce((s, a) => s + a.totalPaid, 0);
  const activeCount = agents.filter((a) => a.status === "active").length;

  const isAdmin = ["super_admin", "admin"].includes((useAuth() as any).user?.role ?? "");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Handshake className="h-6 w-6 text-primary" />
            Agents & Resellers
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Commission tracking for employees and external resellers</p>
        </div>
        {isAdmin && (
          <Button onClick={openAdd} className="gap-2">
            <Plus className="h-4 w-4" />
            Add Agent
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Users className="h-4 w-4" /> Active Agents
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeCount}</div>
            <div className="text-xs text-muted-foreground">{agents.length} total registered</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-500" /> Total Due
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{fmt(totalDue)}</div>
            <div className="text-xs text-muted-foreground">Unpaid commission</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-500" /> Total Paid
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{fmt(totalPaid)}</div>
            <div className="text-xs text-muted-foreground">Commission paid to date</div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground text-sm">Loading...</div>
          ) : agents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
              <Handshake className="h-10 w-10 opacity-30" />
              <p className="text-sm">No agents yet. Add your first agent or reseller.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8"></TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead className="text-right">Sales</TableHead>
                  <TableHead className="text-right">Earned</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Due</TableHead>
                  <TableHead className="w-24"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {agents.map((agent) => (
                  <React.Fragment key={agent.id}>
                    <TableRow
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={() => handleExpand(agent)}
                    >
                      <TableCell className="text-muted-foreground">
                        {expandedId === agent.id ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{agent.name}</div>
                        {agent.phone && <div className="text-xs text-muted-foreground">{agent.phone}</div>}
                        {agent.status === "inactive" && (
                          <Badge variant="secondary" className="text-xs mt-0.5">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={agent.type === "employee"
                            ? "border-blue-200 text-blue-700 bg-blue-50"
                            : "border-amber-200 text-amber-700 bg-amber-50"
                          }
                        >
                          {agent.type === "employee" ? "Employee" : "Reseller"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-sm">
                          {agent.commissionType === "percent"
                            ? `${agent.commissionValue}%`
                            : fmt(agent.commissionValue) + "/sale"
                          }
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="font-medium">{agent.salesCount}</div>
                        <div className="text-xs text-muted-foreground">{fmt(agent.totalSales)}</div>
                      </TableCell>
                      <TableCell className="text-right font-medium">{fmt(agent.totalCommission)}</TableCell>
                      <TableCell className="text-right text-green-700">{fmt(agent.totalPaid)}</TableCell>
                      <TableCell className="text-right">
                        {agent.totalDue > 0 ? (
                          <span className="font-semibold text-red-600">{fmt(agent.totalDue)}</span>
                        ) : (
                          <span className="text-green-600 text-sm">✓ Clear</span>
                        )}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          {agent.totalDue > 0 && (
                            <Button
                              size="sm"
                              variant="default"
                              className="h-7 px-2 text-xs gap-1"
                              onClick={(e) => { e.stopPropagation(); openPay(agent); }}
                            >
                              <Wallet className="h-3 w-3" />
                              Pay
                            </Button>
                          )}
                          {isAdmin && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-7 w-7">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => openEdit(agent)}>
                                  <Pencil className="h-4 w-4 mr-2" /> Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-red-600"
                                  onClick={() => handleDelete(agent)}
                                >
                                  <Trash2 className="h-4 w-4 mr-2" /> Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>

                    {/* Expanded detail row */}
                    {expandedId === agent.id && (
                      <TableRow key={`${agent.id}-detail`} className="bg-muted/20 hover:bg-muted/20">
                        <TableCell colSpan={9} className="p-0">
                          <div className="px-6 py-4 space-y-4">
                            {expandLoading ? (
                              <div className="text-sm text-muted-foreground py-4 text-center">Loading...</div>
                            ) : expandDetail ? (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* Sales */}
                                <div>
                                  <h4 className="text-sm font-semibold mb-2 flex items-center gap-1">
                                    <ShoppingBag className="h-4 w-4 text-primary" /> Sales ({expandDetail.sales.length})
                                  </h4>
                                  {expandDetail.sales.length === 0 ? (
                                    <p className="text-xs text-muted-foreground">No sales yet</p>
                                  ) : (
                                    <div className="space-y-1 max-h-48 overflow-y-auto">
                                      {expandDetail.sales.map((s) => (
                                        <div key={s.id} className="flex items-center justify-between text-sm bg-background rounded px-3 py-1.5 border">
                                          <div>
                                            <span className="font-medium">
                                              {s.clientId ? `Client #${s.clientId}` : s.walkinName ?? "Walk-in"}
                                            </span>
                                            <span className="text-xs text-muted-foreground ml-2">{s.installDate}</span>
                                          </div>
                                          <div className="text-right">
                                            <div className="text-xs text-muted-foreground">{fmt(s.amount)}</div>
                                            <div className="text-xs font-semibold text-primary">+{fmt(s.commission)}</div>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {/* Payment history */}
                                <div>
                                  <h4 className="text-sm font-semibold mb-2 flex items-center gap-1">
                                    <Wallet className="h-4 w-4 text-green-600" /> Payment History ({expandDetail.payments.length})
                                  </h4>
                                  {expandDetail.payments.length === 0 ? (
                                    <p className="text-xs text-muted-foreground">No payments yet</p>
                                  ) : (
                                    <div className="space-y-1 max-h-48 overflow-y-auto">
                                      {expandDetail.payments.map((p) => (
                                        <div key={p.id} className="flex items-center justify-between text-sm bg-background rounded px-3 py-1.5 border">
                                          <div>
                                            <span className="font-medium">{periodLabel(p.period)}</span>
                                            <Badge variant="outline" className="ml-2 text-xs px-1 py-0">{p.method}</Badge>
                                            {p.notes && <div className="text-xs text-muted-foreground">{p.notes}</div>}
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <span className="font-semibold text-green-700">{fmt(p.commissionAmount)}</span>
                                            {isAdmin && (
                                              <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-6 w-6 text-red-400 hover:text-red-600"
                                                onClick={() => handleDeletePayment(p.id)}
                                              >
                                                <Trash2 className="h-3 w-3" />
                                              </Button>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Agent Dialog */}
      <Dialog
        open={addOpen || editAgent !== null}
        onOpenChange={(o) => { if (!o) { setAddOpen(false); setEditAgent(null); } }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editAgent ? "Edit Agent" : "Add Agent / Reseller"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input
                placeholder="Agent name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input
                  placeholder="01XXXXXXXXX"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  placeholder="email@example.com"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as any }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="employee">Employee</SelectItem>
                    <SelectItem value="external">Reseller / External</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as any }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Commission */}
            <div className="space-y-2 border rounded-lg p-3 bg-muted/30">
              <Label className="text-sm font-semibold flex items-center gap-1">
                <TrendingUp className="h-4 w-4 text-primary" /> Commission
              </Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Type</Label>
                  <Select value={form.commissionType} onValueChange={(v) => setForm((f) => ({ ...f, commissionType: v as any }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">Percent (%)</SelectItem>
                      <SelectItem value="fixed">Fixed (৳ per sale)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    {form.commissionType === "percent" ? "Percentage (%)" : "Amount per sale (৳)"}
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    step={form.commissionType === "percent" ? "0.1" : "1"}
                    placeholder={form.commissionType === "percent" ? "e.g. 10" : "e.g. 500"}
                    value={form.commissionValue}
                    onChange={(e) => setForm((f) => ({ ...f, commissionValue: e.target.value }))}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {form.commissionType === "percent"
                  ? `Sale amount-এর ${form.commissionValue || "0"}% commission পাবে`
                  : `প্রতিটি sale-এ ${form.commissionValue ? fmt(Number(form.commissionValue)) : "৳0"} commission পাবে`
                }
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea
                placeholder="Any additional notes..."
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAddOpen(false); setEditAgent(null); }}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : editAgent ? "Update" : "Add Agent"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pay Commission Dialog */}
      <Dialog open={payAgent !== null} onOpenChange={(o) => { if (!o) { setPayAgent(null); setDetail(null); } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" />
              Commission Pay — {payAgent?.name}
            </DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Loading...</div>
          ) : (
            <div className="space-y-4 py-2">
              {/* Summary */}
              {detail && (
                <div className="bg-muted/40 rounded-lg p-3 space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total sales</span>
                    <span className="font-medium">{fmt(detail.totalSales)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Commission earned</span>
                    <span className="font-medium">{fmt(detail.totalCommission)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Already paid</span>
                    <span className="text-green-700 font-medium">−{fmt(detail.totalPaid)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-1 font-semibold">
                    <span>Current due</span>
                    <span className={detail.totalDue > 0 ? "text-red-600" : "text-green-600"}>
                      {fmt(detail.totalDue)}
                    </span>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Period</Label>
                <Input
                  type="date"
                  value={payForm.period}
                  onChange={(e) => setPayForm((f) => ({ ...f, period: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>Amount to Pay (৳)</Label>
                  {detail && detail.totalDue > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-xs px-2 text-primary"
                      onClick={() => setPayForm((f) => ({ ...f, commissionAmount: String(detail.totalDue) }))}
                    >
                      Full due ({fmt(detail.totalDue)})
                    </Button>
                  )}
                </div>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  value={payForm.commissionAmount}
                  onChange={(e) => setPayForm((f) => ({ ...f, commissionAmount: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Payment Date</Label>
                <Input
                  type="date"
                  value={payForm.payDate}
                  onChange={(e) => setPayForm((f) => ({ ...f, payDate: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select value={payForm.method} onValueChange={(v) => setPayForm((f) => ({ ...f, method: v, accountNumber: "", transactionId: "" }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="bkash">bKash</SelectItem>
                    <SelectItem value="nagad">Nagad</SelectItem>
                    <SelectItem value="bank">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {payForm.method !== "cash" && (
                <>
                  <div className="space-y-1.5">
                    <Label>Account Number</Label>
                    <Input
                      placeholder={payForm.method === "bank" ? "Bank account no." : `${payForm.method === "bkash" ? "bKash" : "Nagad"} number`}
                      value={payForm.accountNumber}
                      onChange={(e) => setPayForm((f) => ({ ...f, accountNumber: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Transaction ID</Label>
                    <Input
                      placeholder="e.g. TXN123456"
                      value={payForm.transactionId}
                      onChange={(e) => setPayForm((f) => ({ ...f, transactionId: e.target.value }))}
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <Label>Notes</Label>
                <Textarea
                  placeholder="Any notes..."
                  rows={2}
                  value={payForm.notes}
                  onChange={(e) => setPayForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setPayAgent(null); setDetail(null); }}>Cancel</Button>
            <Button onClick={handlePay} disabled={paying || detailLoading} className="gap-2">
              <Wallet className="h-4 w-4" />
              {paying ? "Processing..." : "Confirm Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
