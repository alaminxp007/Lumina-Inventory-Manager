import { useState, useMemo, useEffect } from "react";
import {
  useListAssignments,
  useUpdateAssignment,
  useDeleteAssignment,
  useListProducts,
  useListClients,
  useListEmployees,
  useListCategories,
  getListAssignmentsQueryKey,
  getListProductsQueryKey,
  getListCategoriesQueryKey,
} from "@workspace/api-client-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RoleBadge } from "@/components/role-badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import {
  Plus, Trash2, Link2, Search, RotateCcw, X,
  User, Users, ShoppingCart, Package, Filter, Check, Gift,
  ChevronDown, ChevronRight, Banknote, Clock, Pencil, Server, ShieldCheck, ShieldOff, PackagePlus,
} from "lucide-react";

// ─── Warranty helpers ─────────────────────────────────────────────────────────

function warrantyStatus(expiresOn: string | null | undefined): "none" | "active" | "expiring" | "expired" {
  if (!expiresOn) return "none";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiresOn);
  if (exp < today) return "expired";
  const thirtyDays = new Date(today);
  thirtyDays.setDate(thirtyDays.getDate() + 30);
  if (exp <= thirtyDays) return "expiring";
  return "active";
}

function WarrantyBadge({ warrantyMonths, warrantyExpiresOn }: { warrantyMonths?: number | null; warrantyExpiresOn?: string | null }) {
  const wm = warrantyMonths ?? 0;
  if (wm === 0) return <span className="text-muted-foreground text-xs">—</span>;
  const status = warrantyStatus(warrantyExpiresOn);
  const configs = {
    active:   { cls: "bg-emerald-50 text-emerald-700 border-emerald-200", label: `${wm}m · ${warrantyExpiresOn}`, Icon: ShieldCheck },
    expiring: { cls: "bg-amber-50 text-amber-700 border-amber-200",   label: `Expiring ${warrantyExpiresOn}`,  Icon: ShieldCheck },
    expired:  { cls: "bg-red-50 text-red-700 border-red-200",         label: `Expired ${warrantyExpiresOn}`,   Icon: ShieldOff },
    none:     { cls: "bg-muted/60 text-muted-foreground border-border", label: `${wm}m warranty`,              Icon: ShieldCheck },
  };
  const { cls, label, Icon } = configs[status];
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium border rounded-full px-2 py-0.5 ${cls}`}>
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtCurrency(n: number) { return "৳" + n.toLocaleString(); }

// ─── Bulk assignment API call ─────────────────────────────────────────────────

async function createBulkAssignment(data: {
  items: Array<{ productId: number; saleType: "paid" | "free"; amount?: number | null }>;
  clientId?: number | null;
  walkinName?: string;
  walkinPhone?: string;
  walkinAddress?: string;
  employeeId: number;
  agentId?: number | null;
  agentCommission?: number | null;
  installDate: string;
  notes?: string | null;
}) {
  const token = localStorage.getItem("isp_token");
  const res = await fetch("/api/assignments/bulk", {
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

// ─── Payments API ─────────────────────────────────────────────────────────────

type PaymentMethod = "cash" | "bkash" | "nagad" | "bank";

type PaymentRecord = {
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
  createdAt: string;
};

async function fetchPayments(): Promise<PaymentRecord[]> {
  const token = localStorage.getItem("isp_token");
  const res = await fetch("/api/payments", {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: "include",
  });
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
}): Promise<PaymentRecord> {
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
  if (!res.ok) throw new Error("Failed to delete payment");
}

const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  bkash: "bKash",
  nagad: "Nagad",
  bank: "Bank Transfer",
};

// ─── Form State ───────────────────────────────────────────────────────────────

type RecipientType = "client" | "walkin" | "network";

type FormState = {
  recipientType: RecipientType;
  clientId: string;
  walkinName: string;
  walkinPhone: string;
  walkinAddress: string;
  networkLocation: string;
  employeeId: string;
  agentId: string;
  agentCommission: string;
  installDate: string;
  notes: string;
};

function makeForm(): FormState {
  return {
    recipientType: "client",
    clientId: "", walkinName: "", walkinPhone: "", walkinAddress: "",
    networkLocation: "",
    employeeId: "",
    agentId: "",
    agentCommission: "",
    installDate: new Date().toISOString().split("T")[0],
    notes: "",
  };
}

const NETWORK_LOCATION_PRESETS = ["Field", "NOC", "Server Room", "Office"];

/** Detect assignments that were stored as internal/network use */
function isInternalAssignment(a: { walkinName?: string | null }): boolean {
  return !!a.walkinName?.startsWith("[Internal]");
}
function internalLabel(walkinName: string | null | undefined): string {
  return (walkinName ?? "").replace(/^\[Internal\]\s*/, "") || "Network Use";
}

// ─── Product Selector ─────────────────────────────────────────────────────────

function ProductSelector({
  products, categories, selectedIds, onToggle,
}: {
  products: any[];
  categories: any[];
  selectedIds: Set<number>;
  onToggle: (id: number) => void;
}) {
  const [typeFilter, setTypeFilter] = useState<"all" | "equipment" | "fiber" | "common">("all");
  const [catFilter, setCatFilter] = useState("all");
  const [subCatFilter, setSubCatFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [commonSub, setCommonSub] = useState<"all" | "onu" | "tj" | "patchcord" | "fiber">("all");

  // Per-group keywords for Common Products sub-filter
  const COMMON_GROUPS = {
    onu:      ["onu"],
    tj:       ["tj"],
    patchcord:["patch cord", "patchcord"],
    fiber:    ["2 core", "2core", "drop cable"],
  } as const;

  const ALL_COMMON_KW = Object.values(COMMON_GROUPS).flat();

  function matchesCommonGroup(p: any, group: keyof typeof COMMON_GROUPS | "all"): boolean {
    const haystack = [p.name, p.brand, p.model, p.subCategory, p.category]
      .filter(Boolean).join(" ").toLowerCase();
    const kws = group === "all" ? ALL_COMMON_KW : COMMON_GROUPS[group];
    return kws.some((kw) => haystack.includes(kw));
  }

  function handleTypeChange(t: "all" | "equipment" | "fiber" | "common") {
    setTypeFilter(t);
    setCatFilter("all");
    setSubCatFilter("all");
    setCommonSub("all");
  }

  const inStock = products.filter((p) => {
    if (p.status !== "in_stock") return false;
    // Exclude fiber drums with no meters remaining
    if (p.unit === "meter" || p.category === "fiber") {
      const rem = Number(p.lengthMeters ?? 0) - Number(p.usedMeters ?? 0);
      if (rem <= 0) return false;
    }
    return true;
  });

  // top-level cats, optionally restricted by type
  const allTopCats = categories.filter((c) => c.parentId == null);
  const topCats = (typeFilter === "all" || typeFilter === "common")
    ? allTopCats
    : allTopCats.filter((c) => c.productType === typeFilter);

  const subCatMap: Record<number, any[]> = {};
  categories.filter((c) => c.parentId != null).forEach((c) => {
    if (!subCatMap[c.parentId!]) subCatMap[c.parentId!] = [];
    subCatMap[c.parentId!].push(c);
  });
  const selectedTopCat = topCats.find((c) => String(c.id) === catFilter);
  const subCats = selectedTopCat ? (subCatMap[selectedTopCat.id] ?? []) : [];

  // ids of top-level cats that match the active type filter
  const allowedTopCatIds = new Set(topCats.map((c) => c.id));

  const filtered = inStock.filter((p) => {
    // common products quick-filter
    if (typeFilter === "common") {
      if (!matchesCommonGroup(p, commonSub)) return false;
    } else if (typeFilter !== "all") {
      // type filter: restrict by productType of the product's top-level category
      const topCat = allTopCats.find((c) => c.id === p.categoryId);
      const productType = topCat?.productType ?? p.productType;
      if (productType !== typeFilter) return false;
    }
    if (catFilter && catFilter !== "all") {
      const cat = categories.find((c) => String(c.id) === catFilter);
      if (cat && p.subCategory !== cat.name && p.category !== cat.name.toLowerCase()) {
        if (String(p.categoryId) !== catFilter) return false;
      }
    }
    if (subCatFilter && subCatFilter !== "all") {
      if (String(p.subCategoryId) !== subCatFilter) return false;
    }
    if (search) {
      const q = search.toLowerCase();
      return (
        (p.name ?? "").toLowerCase().includes(q) ||
        (p.brand ?? "").toLowerCase().includes(q) ||
        (p.model ?? "").toLowerCase().includes(q) ||
        (p.serialNumber ?? "").toLowerCase().includes(q) ||
        (p.macAddress ?? "").toLowerCase().includes(q) ||
        (p.subCategory ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-2">
      {/* Type toggle */}
      <div className="flex gap-1.5 flex-wrap">
        {(["common", "all", "equipment", "fiber"] as const).map((t) => {
          const labels = { common: "⚡ Common Products", all: "All Types", equipment: "Product / Equipment", fiber: "Fiber" };
          const active = typeFilter === t;
          const colors = {
            common: active ? "bg-green-50 border-green-500 text-green-700" : "border-green-300 text-green-700 hover:bg-green-50",
            all: active ? "bg-gray-100 border-gray-400 text-gray-700" : "",
            equipment: active ? "bg-blue-50 border-blue-400 text-blue-700" : "",
            fiber: active ? "bg-orange-50 border-orange-400 text-orange-700" : "",
          };
          return (
            <button
              key={t}
              type="button"
              onClick={() => handleTypeChange(t)}
              className={`px-3 py-1 rounded-md border text-xs font-medium transition-colors ${
                active ? colors[t] : t === "common" ? colors[t] : "border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              {labels[t]}
            </button>
          );
        })}
      </div>

      {/* Common Products sub-filter chips */}
      {typeFilter === "common" && (
        <div className="flex gap-1.5 flex-wrap">
          {(["all", "onu", "tj", "patchcord", "fiber"] as const).map((g) => {
            const labels = { all: "All", onu: "ONU", tj: "TJ", patchcord: "Patch Cord", fiber: "2-core Fiber" };
            const active = commonSub === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setCommonSub(g)}
                className={`px-2.5 py-0.5 rounded-full border text-xs font-medium transition-colors ${
                  active
                    ? "bg-green-600 border-green-600 text-white"
                    : "border-green-300 text-green-700 hover:bg-green-50"
                }`}
              >
                {labels[g]}
              </button>
            );
          })}
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[140px]">
          <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search serial, name, MAC..." className="pl-7 h-8 text-xs" />
        </div>
        {typeFilter !== "common" && (
          <Select value={catFilter} onValueChange={(v) => { setCatFilter(v); setSubCatFilter("all"); }}>
            <SelectTrigger className="h-8 text-xs w-36">
              <Filter className="h-3 w-3 mr-1 text-muted-foreground" />
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {topCats.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {typeFilter !== "common" && subCats.length > 0 && (
          <Select value={subCatFilter} onValueChange={setSubCatFilter}>
            <SelectTrigger className="h-8 text-xs w-36">
              <SelectValue placeholder="Sub-category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sub-cats</SelectItem>
              {subCats.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Product list */}
      <div className="border rounded-lg max-h-52 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="text-center py-6 text-xs text-muted-foreground">
            <Package className="h-5 w-5 mx-auto mb-1 opacity-40" />
            No in-stock products match filters
          </div>
        ) : (
          filtered.map((p) => {
            const selected = selectedIds.has(p.id);
            return (
              <div
                key={p.id}
                role="checkbox"
                aria-checked={selected}
                tabIndex={0}
                onClick={() => onToggle(p.id)}
                onKeyDown={(e) => e.key === " " || e.key === "Enter" ? onToggle(p.id) : undefined}
                className={`w-full flex items-center gap-2 px-3 py-2 border-b last:border-0 transition-colors text-xs cursor-pointer select-none ${
                  selected ? "bg-primary/10 border-l-2 border-l-primary" : "hover:bg-muted/40"
                }`}
              >
                <div className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center ${
                  selected ? "bg-primary border-primary" : "border-muted-foreground/40"
                }`}>
                  {selected && <Check className="h-3 w-3 text-primary-foreground" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{p.name}
                    {p.brand && <span className="text-muted-foreground font-normal"> · {p.brand}</span>}
                    {p.model && <span className="text-muted-foreground font-normal"> {p.model}</span>}
                  </div>
                  <div className="text-muted-foreground flex gap-2 flex-wrap">
                    <span>{p.subCategory}</span>
                    {p.serialNumber && <span className="font-mono">S/N: {p.serialNumber}</span>}
                    {p.macAddress && <span className="font-mono">MAC: {p.macAddress}</span>}
                    {(p.unit === "meter" || p.category === "fiber") && (() => {
                      const rem = Number(p.lengthMeters ?? 0) - Number(p.usedMeters ?? 0);
                      return (
                        <span className={`font-medium ${rem <= 0 ? "text-red-500" : "text-blue-600"}`}>
                          {rem}m left
                        </span>
                      );
                    })()}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-medium text-emerald-700">{fmtCurrency(p.salePrice ?? 0)}</div>
                  {(p.unit === "meter" || p.category === "fiber") && (() => {
                    const perM = p.lengthMeters ? Math.round((Number(p.salePrice ?? 0) / Number(p.lengthMeters)) * 100) / 100 : 0;
                    return perM > 0 ? <div className="text-[10px] text-muted-foreground">{fmtCurrency(perM)}/m</div> : null;
                  })()}
                </div>
              </div>
            );
          })
        )}
      </div>
      <div className="text-[10px] text-muted-foreground">
        {filtered.length} in-stock · {selectedIds.size} selected
      </div>
    </div>
  );
}

// ─── Edit Assignment Dialog ───────────────────────────────────────────────────

function EditAssignmentDialog({ assignment: a, onClose, onSaved, agents }: {
  assignment: Record<string, any>;
  onClose: () => void;
  onSaved: () => void;
  agents: Array<{ id: number; name: string; type: string; commissionType: string; commissionValue: number }>;
}) {
  const { toast } = useToast();
  const updateAssignment = useUpdateAssignment();

  const isInternal = isInternalAssignment(a);
  const isWalkin = !a.clientId && !!a.walkinName && !isInternal;
  // Only allow marking returned if currently active — backend has no reverse handler
  const canMarkReturned = a.status === "active";

  // Internal-use assignments are always free — lock saleType
  const [saleType, setSaleType]       = useState<"paid" | "free">(isInternal ? "free" : (a.saleType ?? "paid"));
  const [amount, setAmount]           = useState(a.amount != null ? String(a.amount) : "");
  const [installDate, setInstallDate] = useState(a.installDate ?? "");
  const [notes, setNotes]             = useState(a.notes ?? "");
  const [walkinName, setWalkinName]   = useState(a.walkinName ?? "");
  const [walkinPhone, setWalkinPhone] = useState(a.walkinPhone ?? "");
  const [walkinAddress, setWalkinAddress] = useState(a.walkinAddress ?? "");
  const [warrantyMonths, setWarrantyMonths] = useState(String(a.warrantyMonths ?? 0));
  const [agentId, setAgentId]         = useState(a.agentId != null ? String(a.agentId) : "");
  const [agentCommission, setAgentCommission] = useState(a.agentCommission != null ? String(a.agentCommission) : "");
  const [saving, setSaving]           = useState(false);
  const [amountError, setAmountError] = useState("");

  // Derive preview of new expiry date from current state
  const previewExpiry = (() => {
    const wm = Number(warrantyMonths) || 0;
    if (!wm || !installDate) return null;
    const d = new Date(installDate + "T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + wm);
    return d.toISOString().split("T")[0];
  })();

  function validate() {
    if (saleType === "paid" && (!amount || Number(amount) <= 0)) {
      setAmountError("Paid assignment-এ amount দিতে হবে");
      return false;
    }
    setAmountError("");
    return true;
  }

  async function handleSave() {
    if (!validate()) return;
    setSaving(true);
    try {
      await updateAssignment.mutateAsync({
        id: a.id,
        data: {
          saleType: isInternal ? "free" : saleType,
          amount: (!isInternal && saleType === "paid") ? Number(amount) : null,
          installDate,
          notes: notes || null,
          warrantyMonths: Number(warrantyMonths) || 0,
          // Internal: walkinName is the sentinel — never overwrite it
          ...(isWalkin ? { walkinName, walkinPhone, walkinAddress } : {}),
          agentId: agentId ? Number(agentId) : null,
          agentCommission: agentId && agentCommission ? Number(agentCommission) : null,
        },
      });
      toast({ title: "Assignment আপডেট হয়েছে ✓" });
      onSaved();
    } catch {
      toast({ title: "আপডেট করতে সমস্যা হয়েছে", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-4 w-4" />
            Edit Assignment
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* Product info — read-only */}
          <div className="rounded-lg border bg-muted/20 px-4 py-3 text-sm space-y-0.5">
            <p className="font-semibold">{a.product?.name ?? "—"}</p>
            {(a.product?.brand || a.product?.model) && (
              <p className="text-xs text-muted-foreground">
                {[a.product?.brand, a.product?.model].filter(Boolean).join(" · ")}
              </p>
            )}
            {a.product?.serialNumber && (
              <p className="text-xs font-mono text-muted-foreground">{a.product.serialNumber}</p>
            )}
            <div className="pt-1">
              <Badge variant={a.status === "active" ? "outline" : "secondary"} className="text-[10px]">
                {a.status}
              </Badge>
              {!canMarkReturned && (
                <span className="ml-2 text-[10px] text-muted-foreground">
                  (returned — status cannot be changed)
                </span>
              )}
            </div>
          </div>

          {/* Recipient — internal = read-only lock, walkin = editable, client = read-only */}
          {isInternal ? (
            <div className="flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-sm">
              <Server className="h-4 w-4 text-indigo-500 shrink-0" />
              <span className="font-medium text-indigo-800">{internalLabel(a.walkinName)}</span>
              <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-600 font-semibold uppercase tracking-wide">Internal Use</span>
            </div>
          ) : isWalkin ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Walk-in Name</Label>
                  <Input value={walkinName} onChange={(e) => setWalkinName(e.target.value)} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Phone</Label>
                  <Input value={walkinPhone} onChange={(e) => setWalkinPhone(e.target.value)} className="h-8 text-xs" />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Address</Label>
                <Input value={walkinAddress} onChange={(e) => setWalkinAddress(e.target.value)} className="h-8 text-xs" placeholder="Walk-in address" />
              </div>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">
              Client: <span className="font-medium text-foreground">{a.client?.name ?? "—"}</span>
            </div>
          )}

          {/* Sale Type + Amount — locked for internal assignments */}
          {isInternal ? (
            <div className="flex items-center gap-2 text-xs text-indigo-600 px-1">
              <Server className="h-3.5 w-3.5" />
              Internal Use assignments are always <strong>free</strong> — no charge applies.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Sale Type</Label>
                <Select value={saleType} onValueChange={(v) => { setSaleType(v as "paid" | "free"); setAmountError(""); }}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="free">Free</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Amount (৳)</Label>
                <Input
                  value={amount}
                  onChange={(e) => { setAmount(e.target.value); setAmountError(""); }}
                  disabled={saleType === "free"}
                  placeholder="Required for paid"
                  className={`h-8 text-xs ${amountError ? "border-destructive" : ""}`}
                  type="number"
                  min={0}
                />
                {amountError && <p className="text-[10px] text-destructive">{amountError}</p>}
              </div>
            </div>
          )}

          {/* Install Date */}
          <div className="space-y-1">
            <Label className="text-xs">Install Date</Label>
            <Input type="date" value={installDate} onChange={(e) => setInstallDate(e.target.value)} className="h-8 text-xs" />
          </div>

          {/* Warranty */}
          <div className="space-y-1">
            <Label className="text-xs flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Warranty (months)
            </Label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={0}
                max={120}
                value={warrantyMonths}
                onChange={(e) => setWarrantyMonths(e.target.value)}
                className="h-8 text-xs w-28"
                placeholder="0 = none"
              />
              {previewExpiry && (
                <span className="text-xs text-muted-foreground">
                  expires <span className="font-medium text-emerald-700">{previewExpiry}</span>
                </span>
              )}
              {!previewExpiry && Number(warrantyMonths) === 0 && (
                <span className="text-xs text-muted-foreground">No warranty</span>
              )}
            </div>
          </div>

          {/* Agent / Commission */}
          {!isInternal && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Agent / Reseller</Label>
                <Select
                  value={agentId || "__none"}
                  onValueChange={(v) => {
                    if (v === "__none") { setAgentId(""); setAgentCommission(""); return; }
                    const agent = agents.find((a) => String(a.id) === v);
                    const saleAmt = Number(amount) || 0;
                    const calc = agent
                      ? agent.commissionType === "percent"
                        ? Math.round(saleAmt * Number(agent.commissionValue) / 100)
                        : Number(agent.commissionValue)
                      : 0;
                    setAgentId(v);
                    setAgentCommission(calc > 0 ? String(calc) : "");
                  }}
                >
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="— কোনো agent নেই —" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">— কোনো agent নেই —</SelectItem>
                    {agents.map((ag) => (
                      <SelectItem key={ag.id} value={String(ag.id)}>
                        {ag.name}{ag.type === "external" ? " (Reseller)" : " (Employee)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {agentId && (
                <div className="space-y-1">
                  <Label className="text-xs">Commission (৳)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="যেমন: 500"
                    value={agentCommission}
                    onChange={(e) => setAgentCommission(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              )}
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1">
            <Label className="text-xs">Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes..."
              className="text-xs resize-none h-20"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Assignments() {
  const { user, can, isSuperAdmin: isSuperAdminUser } = useAuth();
  const { data: assignments, isLoading } = useListAssignments();
  const { data: products } = useListProducts();
  const { data: clients } = useListClients();
  const { data: employees } = useListEmployees();
  const { data: allCats } = useListCategories({}, { query: { queryKey: getListCategoriesQueryKey() as any } });
  const updateAssignment = useUpdateAssignment();
  const deleteAssignment = useDeleteAssignment();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [saleTypeFilter, setSaleTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [recipientTypeFilter, setRecipientTypeFilter] = useState<"all" | "client" | "walkin" | "internal">("all");
  const [dialog, setDialog] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleteGroup, setDeleteGroup] = useState<{ ids: number[]; label: string } | null>(null);
  const [editAssignment, setEditAssignment] = useState<any | null>(null);
  const [form, setForm] = useState<FormState>(makeForm());
  const [selectedProductIds, setSelectedProductIds] = useState<Set<number>>(new Set());
  const [freeProductIds, setFreeProductIds] = useState<Set<number>>(new Set());
  const [fiberMeters, setFiberMeters] = useState<Record<number, string>>({});
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [commissionAutoFilled, setCommissionAutoFilled] = useState(false);

  // ── Payment state ──
  type PayDialogState = {
    open: boolean;
    groupKey: string;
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
  const [payDialog, setPayDialog] = useState<PayDialogState | null>(null);

  const { data: payments, refetch: refetchPayments } = useQuery({
    queryKey: ["payments"],
    queryFn: fetchPayments,
  });

  const { data: agentList } = useQuery({
    queryKey: ["agents"],
    queryFn: async () => {
      const token = localStorage.getItem("isp_token");
      const res = await fetch("/api/agents", { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!res.ok) return [];
      return res.json() as Promise<Array<{ id: number; name: string; type: string; status: string; commissionType: string; commissionValue: number }>>;
    },
  });
  const activeAgents = (agentList ?? []).filter((a) => a.status === "active");

  const payCreate = useMutation({ mutationFn: createPayment });
  const payDelete = useMutation({ mutationFn: deletePayment });

  function toggleGroup(key: string) {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const canCreate = can("assignments", "add");
  const canEditAssignment = can("assignments", "edit");
  const canDelete = can("assignments", "delete");
  const cats = allCats ?? [];

  const bulkCreate = useMutation({
    mutationFn: createBulkAssignment,
  });

  function invalidate() {
    qc.invalidateQueries({ queryKey: getListAssignmentsQueryKey() });
    qc.invalidateQueries({ queryKey: getListProductsQueryKey() });
    refetchPayments();
  }

  function openCreate() {
    setForm(makeForm());
    setSelectedProductIds(new Set());
    setFreeProductIds(new Set());
    setFiberMeters({});
    setCommissionAutoFilled(false);
    setDialog(true);
  }

  function openAddToGroup(group: { clientId: number | null; walkinName: string; walkinPhone: string; recipientAddress: string; employeeId: number; installDate: string; isWalkin: boolean; isInternal: boolean }) {
    setForm({
      ...makeForm(),
      recipientType: group.isInternal ? "network" : group.isWalkin ? "walkin" : "client",
      clientId: group.clientId ? String(group.clientId) : "",
      walkinName: group.walkinName ?? "",
      walkinPhone: group.walkinPhone ?? "",
      walkinAddress: group.recipientAddress ?? "",
      employeeId: String(group.employeeId),
      installDate: group.installDate,
    });
    setSelectedProductIds(new Set());
    setFreeProductIds(new Set());
    setFiberMeters({});
    setCommissionAutoFilled(false);
    setDialog(true);
  }

  function toggleProduct(id: number) {
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        setFreeProductIds((f) => { const fn = new Set(f); fn.delete(id); return fn; });
        setFiberMeters((m) => { const nm = { ...m }; delete nm[id]; return nm; });
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function toggleFree(id: number) {
    setFreeProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Price summary for selected products
  const selectedProducts = useMemo(() =>
    (products ?? []).filter((p) => selectedProductIds.has(p.id)),
    [products, selectedProductIds]
  );

  // True when any selected fiber product has an invalid / missing meter value
  const hasFiberError = useMemo(() =>
    selectedProducts.some((p) => {
      const isFiber = (p as any).unit === "meter" || (p as any).category === "fiber";
      if (!isFiber) return false;
      const remaining = Number((p as any).lengthMeters ?? 0) - Number((p as any).usedMeters ?? 0);
      const metersVal = fiberMeters[(p as any).id] ?? "";
      const metersNum = Number(metersVal);
      return metersVal === "" || metersNum <= 0 || metersNum > remaining;
    }),
    [selectedProducts, fiberMeters]
  );

  // Helper: effective price for a product (fiber = per-meter rate × meters entered)
  function effectivePrice(p: any): number {
    const isFiber = p.unit === "meter" || p.category === "fiber";
    if (isFiber) {
      const meters = Number(fiberMeters[p.id] ?? 0);
      const length = Number(p.lengthMeters ?? 0);
      if (length > 0 && meters > 0) {
        const perMeter = (p.salePrice ?? 0) / length;
        return Math.round(perMeter * meters * 100) / 100;
      }
      return 0;
    }
    return p.salePrice ?? 0;
  }

  const paidProducts = selectedProducts.filter((p) => !freeProductIds.has(p.id));
  const totalSalePrice = selectedProducts.reduce((s, p) => s + effectivePrice(p), 0);
  const paidTotal = paidProducts.reduce((s, p) => s + effectivePrice(p), 0);
  const freeCount = freeProductIds.size;

  // Auto-recalculate commission when paidTotal changes (only if it was auto-filled, not manually edited)
  useEffect(() => {
    if (!commissionAutoFilled || !form.agentId) return;
    const agent = (agentList ?? []).find((a) => String(a.id) === form.agentId);
    if (!agent) return;
    const calculated = agent.commissionType === "percent"
      ? Math.round(paidTotal * Number(agent.commissionValue) / 100)
      : Number(agent.commissionValue);
    setForm((f) => ({ ...f, agentCommission: calculated > 0 ? String(calculated) : "" }));
  }, [paidTotal]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSave() {
    if (selectedProductIds.size === 0) {
      toast({ title: "অন্তত একটি product select করুন", variant: "destructive" }); return;
    }
    if (!form.employeeId || !form.installDate) {
      toast({ title: "Employee এবং Install Date দিতে হবে", variant: "destructive" }); return;
    }
    if (form.recipientType === "client" && !form.clientId) {
      toast({ title: "Client select করুন", variant: "destructive" }); return;
    }
    if (form.recipientType === "walkin" && !form.walkinName.trim()) {
      toast({ title: "Walk-in customer এর নাম দিন", variant: "destructive" }); return;
    }
    if (form.recipientType === "network" && !form.networkLocation.trim()) {
      toast({ title: "Network location লিখুন (যেমন: Field, NOC, Server Room)", variant: "destructive" }); return;
    }

    // Validate fiber meters
    for (const p of selectedProducts) {
      const isFiber = p.unit === "meter" || p.category === "fiber";
      if (isFiber) {
        const meters = Number(fiberMeters[p.id] ?? 0);
        const remaining = Number(p.lengthMeters ?? 0) - Number(p.usedMeters ?? 0);
        if (!meters || meters <= 0) {
          toast({ title: `"${p.name}" এর জন্য কত মিটার assign করবেন তা লিখুন`, variant: "destructive" }); return;
        }
        if (meters > remaining) {
          toast({ title: `"${p.name}" এ মাত্র ${remaining}m বাকি আছে, ${meters}m দেওয়া সম্ভব নয়`, variant: "destructive" }); return;
        }
      }
    }

    const isNetwork = form.recipientType === "network";
    const items = selectedProducts.map((p) => {
      const isFiber = p.unit === "meter" || p.category === "fiber";
      const isFree = isNetwork || freeProductIds.has(p.id);
      return {
        productId: p.id,
        saleType: isFree ? ("free" as const) : ("paid" as const),
        amount: isFree ? null : effectivePrice(p),
        ...(isFiber ? { metersAssigned: Number(fiberMeters[p.id]) } : {}),
      };
    });

    try {
      await bulkCreate.mutateAsync({
        items,
        clientId: form.recipientType === "client" ? Number(form.clientId) : null,
        walkinName: isNetwork
          ? `[Internal] ${form.networkLocation.trim()}`
          : form.recipientType === "walkin" ? form.walkinName.trim() : undefined,
        walkinPhone: form.recipientType === "walkin" ? form.walkinPhone.trim() || undefined : undefined,
        walkinAddress: form.recipientType === "walkin" ? form.walkinAddress.trim() || undefined : undefined,
        employeeId: Number(form.employeeId),
        agentId: form.agentId ? Number(form.agentId) : null,
        agentCommission: form.agentId && form.agentCommission ? Number(form.agentCommission) : null,
        installDate: form.installDate,
        notes: form.notes || null,
      });
      const freeMsg = freeCount > 0 ? ` (${freeCount}টি free)` : "";
      toast({ title: `${selectedProductIds.size}টি product assign সম্পন্ন${freeMsg}` });
      invalidate();
      setDialog(false);
    } catch (e: any) {
      const msg = e?.error || e?.message || "Error saving assignment";
      toast({ title: msg, variant: "destructive" });
    }
  }

  async function handleReturn(id: number) {
    try {
      await updateAssignment.mutateAsync({ id, data: { status: "returned" } });
      toast({ title: "Product stock এ ফিরে এসেছে" });
      invalidate();
    } catch { toast({ title: "Error returning product", variant: "destructive" }); }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await deleteAssignment.mutateAsync({ id: deleteId });
      toast({ title: "Assignment মুছে ফেলা হয়েছে" });
      invalidate(); setDeleteId(null);
    } catch { toast({ title: "Error deleting assignment", variant: "destructive" }); }
  }

  async function handleDeleteGroup() {
    if (!deleteGroup) return;
    try {
      for (const id of deleteGroup.ids) {
        await deleteAssignment.mutateAsync({ id });
      }
      toast({ title: `${deleteGroup.ids.length}টি assignment মুছে ফেলা হয়েছে` });
      invalidate(); setDeleteGroup(null);
    } catch { toast({ title: "Error deleting assignments", variant: "destructive" }); }
  }

  // Canonical group totals from ALL assignments (not filtered) — so search/filter never skews financial due
  const canonicalGroupTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of assignments ?? []) {
      const isWalkin = !a.clientId && !!a.walkinName;
      const recipientKey = isWalkin
        ? `walkin:${a.walkinName}:${a.walkinPhone ?? ""}`
        : `client:${a.clientId}`;
      const key = `${a.installDate}|${recipientKey}|${a.employeeId}`;
      map.set(key, (map.get(key) ?? 0) + (a.amount ? Number(a.amount) : 0));
    }
    return map;
  }, [assignments]);

  const filtered = (assignments ?? []).filter((a) => {
    const q = search.toLowerCase();
    const recipientName = a.client?.name ?? a.walkinName ?? "";
    const matchSearch = !search ||
      (a.product?.name ?? "").toLowerCase().includes(q) ||
      recipientName.toLowerCase().includes(q) ||
      (a.employee?.name ?? "").toLowerCase().includes(q) ||
      (a.walkinPhone ?? "").includes(q) ||
      (a.product?.serialNumber ?? "").toLowerCase().includes(q) ||
      (a.product?.macAddress ?? "").toLowerCase().includes(q) ||
      ((a.client as any)?.pppoeId ?? "").toLowerCase().includes(q) ||
      (a.client?.connectionId ?? "").toLowerCase().includes(q);
    const matchSale = saleTypeFilter === "all" || saleTypeFilter === "due" || a.saleType === saleTypeFilter;
    const matchStatus = statusFilter === "all" || a.status === statusFilter;
    const aIsInternal = !a.clientId && (a.walkinName ?? "").startsWith("[Internal]");
    const aIsWalkin   = !a.clientId && !!a.walkinName && !aIsInternal;
    const aIsClient   = !!a.clientId;
    const matchRecipientType =
      recipientTypeFilter === "all" ||
      (recipientTypeFilter === "client"   && aIsClient) ||
      (recipientTypeFilter === "walkin"   && aIsWalkin) ||
      (recipientTypeFilter === "internal" && aIsInternal);
    return matchSearch && matchSale && matchStatus && matchRecipientType;
  });

  // Group assignments: same installDate + recipient + employee → one accordion card
  const groupMap = new Map<string, {
    key: string;
    installDate: string;
    recipientName: string;
    recipientSub: string;
    recipientAddress: string;
    employeeName: string;
    employeeId: number;
    clientId: number | null;
    walkinName: string;
    walkinPhone: string;
    isWalkin: boolean;
    isInternal: boolean;
    items: typeof filtered;
  }>();
  for (const a of filtered) {
    const isInternal = isInternalAssignment(a);
    const isWalkin = !a.clientId && !!a.walkinName && !isInternal;
    const recipientKey = isInternal
      ? `internal:${a.walkinName}`
      : isWalkin
        ? `walkin:${a.walkinName}:${a.walkinPhone ?? ""}`
        : `client:${a.clientId}`;
    const key = `${a.installDate}|${recipientKey}|${a.employeeId}`;
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        key,
        installDate: a.installDate ?? "",
        recipientName: isInternal
          ? internalLabel(a.walkinName)
          : (a.client?.name ?? a.walkinName ?? "—"),
        recipientSub: isWalkin ? (a.walkinPhone ?? "") : isInternal ? "" : ((a.client as any)?.pppoeId ?? a.client?.connectionId ?? ""),
        recipientAddress: isWalkin ? ((a as any).walkinAddress ?? "") : "",
        employeeName: a.employee?.name ?? "—",
        employeeRole: (a.employee as any)?.role ?? null,
        employeeId: a.employeeId,
        clientId: a.clientId ?? null,
        walkinName: a.walkinName ?? "",
        walkinPhone: a.walkinPhone ?? "",
        isWalkin,
        isInternal,
        items: [],
      });
    }
    groupMap.get(key)!.items.push(a);
  }
  const filteredGroups = Array.from(groupMap.values()).sort((a, b) =>
    b.installDate.localeCompare(a.installDate)
  );

  // Build payment lookup: groupKey → list of payments
  // Payment group key matches assignment group key
  const paymentsByGroup = new Map<string, PaymentRecord[]>();
  for (const p of payments ?? []) {
    const recipientKey = p.clientId
      ? `client:${p.clientId}`
      : `walkin:${p.walkinName ?? ""}:${p.walkinPhone ?? ""}`;
    const key = `${p.installDate}|${recipientKey}|${p.employeeId}`;
    if (!paymentsByGroup.has(key)) paymentsByGroup.set(key, []);
    paymentsByGroup.get(key)!.push(p);
  }

  const displayGroups = saleTypeFilter === "due"
    ? filteredGroups.filter((g) => {
        const total = g.items.reduce((s, a) => s + Number(a.amount ?? 0), 0);
        const paid  = (paymentsByGroup.get(g.key) ?? []).reduce((s, p) => s + Number(p.amount ?? 0) + Number(p.discount ?? 0), 0);
        return Math.max(0, total - paid) > 0;
      })
    : filteredGroups;

  const totalActive = (assignments ?? []).filter((a) => a.status === "active").length;
  const totalRevenue = (assignments ?? []).reduce((s, a) => s + Number(a.amount ?? 0), 0);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Link2 className="h-6 w-6 text-primary" />Assignments</h1>
          <p className="text-muted-foreground text-sm">
            {assignments?.length ?? 0} total · {totalActive} active ·
            Revenue {fmtCurrency(totalRevenue)}
          </p>
        </div>
        {canCreate && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4 mr-2" /> Assign Products
          </Button>
        )}
      </div>

      {/* Recipient type tabs */}
      {(() => {
        // Count unique groups per type (ignoring recipientTypeFilter, respecting other filters)
        const baseFiltered = (assignments ?? []).filter((a) => {
          const q = search.toLowerCase();
          const recipientName = a.client?.name ?? a.walkinName ?? "";
          const matchSearch = !search ||
            (a.product?.name ?? "").toLowerCase().includes(q) ||
            recipientName.toLowerCase().includes(q) ||
            (a.employee?.name ?? "").toLowerCase().includes(q) ||
            (a.walkinPhone ?? "").includes(q) ||
            (a.product?.serialNumber ?? "").toLowerCase().includes(q) ||
            (a.product?.macAddress ?? "").toLowerCase().includes(q) ||
            ((a.client as any)?.pppoeId ?? "").toLowerCase().includes(q) ||
            (a.client?.connectionId ?? "").toLowerCase().includes(q);
          const matchSale = saleTypeFilter === "all" || saleTypeFilter === "due" || a.saleType === saleTypeFilter;
          const matchStatus = statusFilter === "all" || a.status === statusFilter;
          return matchSearch && matchSale && matchStatus;
        });
        const countGroups = (pred: (a: typeof baseFiltered[0]) => boolean) => {
          const keys = new Set<string>();
          for (const a of baseFiltered) {
            if (!pred(a)) continue;
            const isInt = isInternalAssignment(a);
            const isWk  = !a.clientId && !!a.walkinName && !isInt;
            const rKey  = isInt ? `internal:${a.walkinName}` : isWk ? `walkin:${a.walkinName}:${a.walkinPhone ?? ""}` : `client:${a.clientId}`;
            keys.add(`${a.installDate}|${rKey}|${a.employeeId}`);
          }
          return keys.size;
        };
        const counts = {
          all:      countGroups(() => true),
          client:   countGroups((a) => !!a.clientId),
          walkin:   countGroups((a) => !a.clientId && !!a.walkinName && !isInternalAssignment(a)),
          internal: countGroups((a) => isInternalAssignment(a)),
        };
        const tabs = [
          { value: "all" as const,      label: "All",                        icon: <Filter className="h-4 w-4" />, color: "blue"    },
          { value: "client" as const,   label: "Company Client",             icon: <Users  className="h-4 w-4" />, color: "violet"  },
          { value: "walkin" as const,   label: "Walk-in / বাইরের ব্যক্তি",  icon: <User   className="h-4 w-4" />, color: "amber"   },
          { value: "internal" as const, label: "Network / Internal Use",     icon: <Server className="h-4 w-4" />, color: "emerald" },
        ] as const;
        const colorMap = {
          blue:    { active: "border-blue-600 bg-blue-100 text-blue-700",          inactive: "border-blue-300 bg-blue-50 text-blue-600 hover:border-blue-500 hover:text-blue-700"          },
          violet:  { active: "border-violet-600 bg-violet-100 text-violet-700",    inactive: "border-violet-300 bg-violet-50 text-violet-600 hover:border-violet-500 hover:text-violet-700"    },
          amber:   { active: "border-amber-600 bg-amber-100 text-amber-700",       inactive: "border-amber-300 bg-amber-50 text-amber-600 hover:border-amber-500 hover:text-amber-700"          },
          emerald: { active: "border-emerald-600 bg-emerald-100 text-emerald-700", inactive: "border-emerald-300 bg-emerald-50 text-emerald-600 hover:border-emerald-500 hover:text-emerald-700" },
          rose:    { active: "border-rose-600 bg-rose-100 text-rose-700",          inactive: "border-rose-300 bg-rose-50 text-rose-600 hover:border-rose-500 hover:text-rose-700"             },
        } as const;
        return (
          <div className="flex gap-2 flex-wrap">
            {tabs.map(({ value, label, icon, color }) => {
              const active = recipientTypeFilter === value;
              const cls = colorMap[color];
              return (
                <button
                  key={value}
                  onClick={() => setRecipientTypeFilter(value)}
                  className={`inline-flex flex-col items-center gap-0 px-3 py-1 rounded-lg border text-xs font-medium transition-colors
                    ${active ? cls.active : cls.inactive}`}
                >
                  <span className="inline-flex items-center gap-1">
                    {icon}
                    {label}
                  </span>
                  <span className={`text-[11px] font-semibold leading-tight`}>
                    {counts[value]}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })()}

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search product, client, employee..." className="pl-9 w-72"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={saleTypeFilter} onValueChange={setSaleTypeFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Sale Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="free">Free</SelectItem>
            <SelectItem value="due">Due</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="returned">Returned</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Accordion list */}
      <div className="space-y-2">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-card border rounded-lg px-4 py-3">
              <Skeleton className="h-5 w-full" />
            </div>
          ))
        ) : displayGroups.length === 0 ? (
          <div className="bg-card border rounded-lg text-center py-12 text-muted-foreground">
            <Link2 className="h-8 w-8 mx-auto mb-2 opacity-30" />
            No assignments found
          </div>
        ) : (
          displayGroups.map((group) => {
            const isOpen = expandedGroups.has(group.key);
            const isWalkin = group.isWalkin;
            const allActive = group.items.every((a) => a.status === "active");
            const allReturned = group.items.every((a) => a.status === "returned");
            const groupStatus = allActive ? "active" : allReturned ? "returned" : "mixed";
            // Use canonical total (all assignments, unfiltered) so filters don't skew due amount
            const groupTotal = canonicalGroupTotals.get(group.key) ?? 0;
            const freeItems = group.items.filter((a) => a.saleType === "free");
            const groupPayments = paymentsByGroup.get(group.key) ?? [];
            const paidAmount = groupPayments.reduce((s, p) => s + Number(p.amount ?? 0) + Number(p.discount ?? 0), 0);
            const dueAmount = Math.max(0, groupTotal - paidAmount);

            return (
              <div key={group.key} className="bg-card border rounded-lg overflow-hidden">
                {/* ── Collapsed header ── */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleGroup(group.key)}
                  onKeyDown={(e) => e.key === "Enter" && toggleGroup(group.key)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/30 transition-colors cursor-pointer select-none"
                >
                  <span className="text-muted-foreground shrink-0">
                    {isOpen
                      ? <ChevronDown className="h-4 w-4" />
                      : <ChevronRight className="h-4 w-4" />}
                  </span>

                  {/* Date */}
                  <span className="text-xs text-muted-foreground shrink-0 w-24">{group.installDate}</span>

                  {/* Recipient */}
                  <span className="flex items-center gap-1.5 min-w-0 shrink-0 w-52">
                    {group.isInternal
                      ? <Server className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                      : isWalkin
                        ? <User className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                        : <Users className="h-3.5 w-3.5 text-blue-500 shrink-0" />}
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-medium text-sm truncate">{group.recipientName}</span>
                        {group.isInternal
                          ? <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200 shrink-0">Network</span>
                          : isWalkin
                            ? <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200 shrink-0">Walk-in</span>
                            : <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200 shrink-0">Client</span>}
                      </span>
                      {group.recipientSub && (
                        <span className="text-xs text-muted-foreground block truncate">{group.recipientSub}</span>
                      )}
                      {group.recipientAddress && (
                        <span className="text-xs text-muted-foreground block truncate">{group.recipientAddress}</span>
                      )}
                    </span>
                  </span>

                  {/* Products chips */}
                  <span className="flex-1 flex flex-wrap gap-1 min-w-0">
                    {group.items.map((a) => (
                      <span key={a.id}
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                          a.saleType === "free"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-muted/60 text-foreground border-border"
                        }`}>
                        {a.product?.name ?? "—"}
                        {a.saleType === "free" && <span className="ml-1 text-[9px] font-bold">FREE</span>}
                      </span>
                    ))}
                  </span>

                  {/* Employee */}
                  <span className="shrink-0 w-36 flex flex-col items-start gap-0.5">
                    <span className="text-sm text-muted-foreground truncate max-w-full">{group.employeeName}</span>
                    <RoleBadge role={group.employeeRole} />
                  </span>

                  {/* Total / Due */}
                  <span className="shrink-0 w-36 flex flex-col gap-0.5">
                    <span className="text-sm font-semibold text-emerald-700">
                      {groupTotal > 0 ? fmtCurrency(groupTotal) : freeItems.length === group.items.length ? "Free" : "—"}
                    </span>
                    {dueAmount > 0 && (
                      <span className="text-xs font-medium text-red-600">Due: {fmtCurrency(dueAmount)}</span>
                    )}
                    {groupTotal > 0 && dueAmount === 0 && paidAmount > 0 && (
                      <span className="text-xs text-emerald-600">✓ Paid</span>
                    )}
                  </span>

                  {/* Status */}
                  <span className="shrink-0">
                    <Badge
                      variant={groupStatus === "active" ? "outline" : groupStatus === "returned" ? "secondary" : "default"}
                      className="text-xs"
                    >
                      {groupStatus === "mixed" ? `${group.items.filter(a => a.status === "active").length} active` : groupStatus}
                    </Badge>
                  </span>

                  {/* Pay button — stop propagation so it doesn't toggle accordion */}
                  {canCreate && groupTotal > 0 ? (
                    <span className="shrink-0 w-[90px] flex justify-end" onClick={(e) => e.stopPropagation()}>
                      <Button
                        size="sm"
                        variant={dueAmount > 0 ? "default" : "outline"}
                        className="h-7 px-2 text-xs gap-1"
                        onClick={() => setPayDialog({
                          open: true,
                          groupKey: group.key,
                          recipientName: group.recipientName,
                          clientId: group.clientId,
                          walkinName: group.walkinName,
                          walkinPhone: group.walkinPhone,
                          employeeId: group.employeeId,
                          installDate: group.installDate,
                          due: dueAmount,
                          amount: dueAmount > 0 ? String(dueAmount) : "",
                          discount: "",
                          method: "cash",
                          accountNumber: "",
                          transactionId: "",
                          notes: "",
                          receivedById: user?.id ?? null,
                        })}
                      >
                        <Banknote className="h-3 w-3" />
                        {dueAmount > 0 ? "Pay" : "Add Payment"}
                      </Button>
                    </span>
                  ) : (
                    <span className="shrink-0 w-[90px]" aria-hidden />
                  )}

                  {/* Edit / Delete — always visible; per-item for single, expand hint for multi */}
                  <span className="shrink-0 flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                    {canEditAssignment && group.items.length === 1 && (
                      <Button size="sm" variant="ghost"
                        className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        title="Edit assignment"
                        onClick={() => setEditAssignment(group.items[0])}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {canEditAssignment && group.items.length > 1 && (
                      <Button size="sm" variant="ghost"
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-blue-600 hover:bg-blue-50"
                        title="Expand row to edit individual items"
                        onClick={() => toggleGroup(group.key)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {canCreate && !group.isInternal && (
                      <Button size="sm" variant="ghost"
                        className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                        title="এই invoice-এ product যোগ করুন"
                        onClick={() => openAddToGroup(group)}
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {canDelete && (
                      <Button size="sm" variant="ghost"
                        className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                        title={group.items.length > 1 ? `Delete all ${group.items.length} assignments` : "Delete assignment"}
                        onClick={() =>
                          group.items.length === 1
                            ? setDeleteId(group.items[0].id)
                            : setDeleteGroup({
                                ids: group.items.map((i) => i.id),
                                label: group.recipientName,
                              })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </span>
                </div>

                {/* ── Expanded rows ── */}
                {isOpen && (
                  <div className="border-t bg-muted/10">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-muted-foreground text-xs bg-muted/30">
                          <th className="text-left px-6 py-2 font-medium">Product</th>
                          <th className="text-left px-4 py-2 font-medium">Serial / MAC</th>
                          <th className="text-left px-4 py-2 font-medium">Qty / Meters</th>
                          <th className="text-left px-4 py-2 font-medium">Type</th>
                          <th className="text-left px-4 py-2 font-medium">Amount</th>
                          <th className="text-left px-4 py-2 font-medium">Warranty</th>
                          <th className="text-left px-4 py-2 font-medium">Status</th>
                          <th className="text-right px-4 py-2 font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.items.map((a) => (
                          <tr key={a.id} className="border-b last:border-0 hover:bg-muted/20">
                            <td className="px-6 py-2.5">
                              <div className="font-medium">{a.product?.name ?? "—"}</div>
                              <div className="text-xs text-muted-foreground">{a.product?.subCategory}</div>
                            </td>
                            <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                              {a.product?.serialNumber && <div>S/N: {a.product.serialNumber}</div>}
                              {a.product?.macAddress && <div>MAC: {a.product.macAddress}</div>}
                              {!a.product?.serialNumber && !a.product?.macAddress && "—"}
                            </td>
                            <td className="px-4 py-2.5 text-sm">
                              {a.metersAssigned != null
                                ? <span className="font-medium text-blue-700">{Number(a.metersAssigned)}m</span>
                                : <span className="text-muted-foreground">1</span>}
                            </td>
                            <td className="px-4 py-2.5">
                              <Badge variant={a.saleType === "paid" ? "default" : "secondary"} className="text-xs">
                                {a.saleType}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5">
                              {a.amount != null ? fmtCurrency(Number(a.amount)) : <span className="text-muted-foreground">—</span>}
                            </td>
                            <td className="px-4 py-2.5">
                              <WarrantyBadge warrantyMonths={(a as any).warrantyMonths} warrantyExpiresOn={(a as any).warrantyExpiresOn} />
                            </td>
                            <td className="px-4 py-2.5">
                              <Badge variant={a.status === "active" ? "outline" : "secondary"} className="text-xs">
                                {a.status}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5 text-right space-x-1">
                              {canEditAssignment && a.status === "active" && (
                                <Button size="sm" variant="ghost" title="Return product" onClick={() => handleReturn(a.id)}>
                                  <RotateCcw className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {canEditAssignment && (
                                <Button size="sm" variant="ghost" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50" title="Edit assignment" onClick={() => setEditAssignment(a)}>
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {canDelete && (
                                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleteId(a.id)}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* ── Payment history ── */}
                    {groupPayments.length > 0 && (
                      <div className="border-t px-4 py-3 space-y-1.5 bg-muted/5">
                        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground mb-2">
                          <Clock className="h-3.5 w-3.5" />
                          Payment History
                        </div>
                        {groupPayments.map((p) => (
                          <div key={p.id} className="space-y-0.5">
                            <div className="flex items-center gap-3 text-sm">
                              <span className="text-xs text-muted-foreground w-20 shrink-0">
                                {new Date(p.createdAt).toLocaleDateString()}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                                {METHOD_LABELS[p.method]}
                              </span>
                              <span className="font-semibold text-emerald-700">
                                {fmtCurrency(p.amount)}
                                {(p.discount ?? 0) > 0 && (
                                  <span className="ml-1 text-[11px] text-amber-600 font-normal">
                                    +{fmtCurrency(p.discount)} disc
                                  </span>
                                )}
                              </span>
                              {p.notes && <span className="text-xs text-muted-foreground truncate">{p.notes}</span>}
                              {canDelete && (
                                <Button size="sm" variant="ghost"
                                  className="ml-auto h-6 w-6 p-0 text-destructive shrink-0"
                                  onClick={() => payDelete.mutate(p.id, {
                                    onSuccess: () => {
                                      refetchPayments();
                                      qc.invalidateQueries({ queryKey: getListAssignmentsQueryKey() });
                                    },
                                    onError: () => toast({ title: "Payment মুছতে সমস্যা হয়েছে", variant: "destructive" }),
                                  })}>
                                  <X className="h-3 w-3" />
                                </Button>
                              )}
                            </div>
                            {p.accountNumber && (
                              <p className="text-[11px] text-muted-foreground pl-[6.5rem]">
                                Acct: {p.accountNumber}
                                {p.transactionId && <span className="ml-2">TXN: {p.transactionId}</span>}
                              </p>
                            )}
                          </div>
                        ))}
                        <div className="flex justify-between text-xs pt-1.5 border-t mt-1">
                          <span className="text-muted-foreground">Total paid</span>
                          <span className="font-semibold text-emerald-700">{fmtCurrency(paidAmount)}</span>
                        </div>
                        {dueAmount > 0 && (
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Remaining due</span>
                            <span className="font-semibold text-red-600">{fmtCurrency(dueAmount)}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* ── Assign Dialog ── */}
      <Dialog open={dialog} onOpenChange={(open) => !open && setDialog(false)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Assign Products</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">

            {/* Recipient type toggle */}
            <div className="space-y-2">
              <Label className="text-xs">Recipient Type</Label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, recipientType: "client", walkinName: "", walkinPhone: "", walkinAddress: "" }))}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                    form.recipientType === "client"
                      ? "bg-blue-50 border-blue-400 text-blue-700"
                      : "border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <Users className="h-4 w-4" /> Company Client
                </button>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, recipientType: "walkin", clientId: "" }))}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                    form.recipientType === "walkin"
                      ? "bg-amber-50 border-amber-400 text-amber-700"
                      : "border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <User className="h-4 w-4" /> Walk-in / বাইরের ব্যক্তি
                </button>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, recipientType: "network", clientId: "", walkinName: "", walkinPhone: "", walkinAddress: "" }))}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                    form.recipientType === "network"
                      ? "bg-indigo-50 border-indigo-400 text-indigo-700"
                      : "border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <Server className="h-4 w-4" /> Network / Internal Use
                </button>
              </div>
            </div>

            {/* Client, Walk-in, or Network fields */}
            {form.recipientType === "client" ? (
              <div className="space-y-1">
                <Label className="text-xs">Client *</Label>
                <Select value={form.clientId} onValueChange={(v) => setForm((f) => ({ ...f, clientId: v }))}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Select active client..." />
                  </SelectTrigger>
                  <SelectContent>
                    {(clients ?? []).filter((c) => c.status === "active").map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}{(c as any).pppoeId ? ` — ${(c as any).pppoeId}` : c.connectionId ? ` (${c.connectionId})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : form.recipientType === "walkin" ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">নাম (Name) *</Label>
                    <Input value={form.walkinName}
                      onChange={(e) => setForm((f) => ({ ...f, walkinName: e.target.value }))}
                      placeholder="Customer এর নাম" className="h-9" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">ফোন (Phone)</Label>
                    <Input value={form.walkinPhone}
                      onChange={(e) => setForm((f) => ({ ...f, walkinPhone: e.target.value }))}
                      placeholder="01XXXXXXXXX" className="h-9" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">ঠিকানা (Address)</Label>
                  <Input value={form.walkinAddress}
                    onChange={(e) => setForm((f) => ({ ...f, walkinAddress: e.target.value }))}
                    placeholder="বাড়ি / রাস্তা / এলাকা" className="h-9" />
                </div>
              </div>
            ) : (
              /* Network / Internal Use */
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 space-y-3">
                <p className="text-xs text-indigo-700 font-medium flex items-center gap-1.5">
                  <Server className="h-3.5 w-3.5" />
                  নিজের নেটওয়ার্ক / ফিল্ড / সার্ভারে ব্যবহারের জন্য — কোনো মূল্য কাটা হবে না।
                </p>
                <div className="space-y-2">
                  <Label className="text-xs">Location / স্থান *</Label>
                  {/* Quick-select presets */}
                  <div className="flex gap-2 flex-wrap">
                    {NETWORK_LOCATION_PRESETS.map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, networkLocation: loc }))}
                        className={`px-3 py-1 rounded-full text-xs border font-medium transition-colors ${
                          form.networkLocation === loc
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "border-border text-muted-foreground hover:border-indigo-400 hover:text-indigo-700"
                        }`}
                      >
                        {loc}
                      </button>
                    ))}
                  </div>
                  {/* Always-visible free-text input — typing deselects preset chips */}
                  <Input
                    value={form.networkLocation}
                    onChange={(e) => setForm((f) => ({ ...f, networkLocation: e.target.value }))}
                    placeholder="যেমন: Field, NOC, Server Room, Switch Room..."
                    className="h-9"
                  />
                </div>
              </div>
            )}

            {/* Product selector */}
            <div className="space-y-1">
              <Label className="text-xs">Products (In Stock) *</Label>
              <ProductSelector
                products={products ?? []}
                categories={cats}
                selectedIds={selectedProductIds}
                onToggle={toggleProduct}
              />
            </div>

            {/* Selected products — per-product free toggle + fiber meters */}
            {selectedProductIds.size > 0 && (
              <div className="space-y-1">
                <Label className="text-xs">Selected Products{form.recipientType === "network" ? " — Internal Use (No Charge)" : " — Pricing"}</Label>
                <div className="border rounded-lg divide-y">
                  {selectedProducts.map((p) => {
                    const isFree = form.recipientType === "network" || freeProductIds.has(p.id);
                    const isFiber = p.unit === "meter" || p.category === "fiber";
                    const remaining = Number(p.lengthMeters ?? 0) - Number(p.usedMeters ?? 0);
                    const metersVal = fiberMeters[p.id] ?? "";
                    const metersNum = Number(metersVal);
                    const length = Number(p.lengthMeters ?? 0);
                    const perMeter = length > 0 ? (p.salePrice ?? 0) / length : 0;
                    const fiberTotal = metersNum > 0 ? Math.round(perMeter * metersNum * 100) / 100 : 0;
                    const metersError = isFiber && metersVal !== "" && (metersNum <= 0 || metersNum > remaining);
                    return (
                      <div key={p.id} className={`px-3 py-2 text-xs transition-colors ${isFree ? "bg-emerald-50" : ""}`}>
                        {/* Top row: name + price + free toggle + remove */}
                        <div className="flex items-center gap-2">
                          <div className="flex-1 min-w-0">
                            <span className="font-medium">{p.name}</span>
                            {p.serialNumber && <span className="text-muted-foreground font-mono ml-1.5">({p.serialNumber})</span>}
                            {p.subCategory && <span className="text-muted-foreground ml-1.5">· {p.subCategory}</span>}
                            {isFiber && (
                              <span className="ml-1.5 text-[9px] bg-blue-100 text-blue-700 border border-blue-200 rounded px-1 font-medium">
                                FIBER · {remaining}m বাকি · {fmtCurrency(Math.round(perMeter * 100) / 100)}/m
                              </span>
                            )}
                          </div>
                          <span className={`font-semibold shrink-0 ${isFree ? "line-through text-muted-foreground" : "text-emerald-700"}`}>
                            {isFiber && metersNum > 0
                              ? fmtCurrency(fiberTotal)
                              : isFiber
                                ? <span className="text-muted-foreground font-normal italic">মিটার দিন</span>
                                : fmtCurrency(p.salePrice ?? 0)
                            }
                          </span>
                          {isFree && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-semibold text-[10px] tracking-wide">
                              FREE
                            </span>
                          )}
                          {form.recipientType === "network" ? (
                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 font-semibold text-[10px] tracking-wide flex items-center gap-1">
                              <Server className="h-2.5 w-2.5" /> Internal
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleFree(p.id)}
                              title={isFree ? "Mark as Paid" : "Mark as Free"}
                              className={`shrink-0 flex items-center gap-1 px-2 py-1 rounded border text-[10px] font-medium transition-colors ${
                                isFree
                                  ? "bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200"
                                  : "bg-muted/40 border-border text-muted-foreground hover:border-emerald-300 hover:text-emerald-700"
                              }`}
                            >
                              <Gift className="h-3 w-3" />
                              {isFree ? "Paid করুন" : "Free করুন"}
                            </button>
                          )}
                          <button type="button" onClick={() => toggleProduct(p.id)}
                            className="shrink-0 text-muted-foreground hover:text-destructive">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Fiber meters input */}
                        {isFiber && (
                          <div className="mt-2 flex items-center gap-2 flex-wrap">
                            <label className="text-muted-foreground shrink-0 font-medium">কত মিটার assign করবেন? *</label>
                            <div className="relative w-[140px]">
                              <Input
                                type="number"
                                min={1}
                                max={remaining}
                                step={0.5}
                                value={metersVal}
                                onChange={(e) => setFiberMeters((m) => ({ ...m, [p.id]: e.target.value }))}
                                placeholder={`max ${remaining}m`}
                                className={`h-7 pr-8 text-xs ${metersError ? "border-destructive" : ""}`}
                              />
                              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground pointer-events-none">m</span>
                            </div>
                            {metersVal !== "" && !metersError && metersNum > 0 && (
                              <span className="text-blue-700 font-semibold text-[11px] bg-blue-50 border border-blue-200 rounded px-2 py-0.5">
                                {metersNum}m × {fmtCurrency(Math.round(perMeter * 100) / 100)} = <span className="text-emerald-700">{fmtCurrency(fiberTotal)}</span>
                              </span>
                            )}
                            {metersError && (
                              <span className="text-destructive text-[10px]">
                                {metersNum <= 0 ? "0 এর বেশি হতে হবে" : `সর্বোচ্চ ${remaining}m`}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Employee + Install Date */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Assigned By *</Label>
                <Select value={form.employeeId} onValueChange={(v) => setForm((f) => ({ ...f, employeeId: v }))}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Select employee..." />
                  </SelectTrigger>
                  <SelectContent>
                    {(employees ?? []).filter((e) => e.status === "active").map((e) => (
                      <SelectItem key={e.id} value={String(e.id)}>
                        {e.name} ({e.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Install Date *</Label>
                <Input type="date" value={form.installDate}
                  onChange={(e) => setForm((f) => ({ ...f, installDate: e.target.value }))}
                  className="h-9" />
              </div>
            </div>

            {/* Agent / Reseller (optional) */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Agent / Reseller (optional)</Label>
                <Select
                  value={form.agentId || "__none"}
                  onValueChange={(v) => {
                    const newAgentId = v === "__none" ? "" : v;
                    if (newAgentId) {
                      const agent = activeAgents.find((a) => String(a.id) === newAgentId) as any;
                      const productTotal = selectedProducts.reduce((sum, p) => sum + Number((p as any).defaultAgentCommission ?? 0), 0);
                      if (productTotal > 0) {
                        setForm((f) => ({ ...f, agentId: newAgentId, agentCommission: String(productTotal) }));
                        setCommissionAutoFilled(true);
                      } else if (agent) {
                        const saleTotal = selectedProducts.reduce((sum, p) => sum + effectivePrice(p), 0);
                        const auto = agent.commissionType === "percent"
                          ? Math.round(saleTotal * Number(agent.commissionValue) / 100)
                          : Number(agent.commissionValue);
                        setForm((f) => ({ ...f, agentId: newAgentId, agentCommission: auto > 0 ? String(auto) : "" }));
                        setCommissionAutoFilled(true);
                      } else {
                        setForm((f) => ({ ...f, agentId: newAgentId, agentCommission: "" }));
                        setCommissionAutoFilled(false);
                      }
                    } else {
                      setForm((f) => ({ ...f, agentId: "", agentCommission: "" }));
                      setCommissionAutoFilled(false);
                    }
                  }}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="কোনো agent নেই" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">— কোনো agent নেই —</SelectItem>
                    {activeAgents.map((a) => (
                      <SelectItem key={a.id} value={String(a.id)}>
                        {a.name}{(a as any).type === "external" ? " (Reseller)" : " (Employee)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {form.agentId && (() => {
                const _agent = activeAgents.find((a) => String(a.id) === form.agentId) as any;
                const _productTotal = selectedProducts.reduce((sum, p) => sum + Number((p as any).defaultAgentCommission ?? 0), 0);
                const _hint = commissionAutoFilled
                  ? _productTotal > 0
                    ? "— product default"
                    : _agent
                      ? _agent.commissionType === "percent"
                        ? `— auto: ${Number(_agent.commissionValue)}%`
                        : `— fixed: ৳${Number(_agent.commissionValue)}`
                      : ""
                  : "";
                return (
                  <div className="space-y-1">
                    <Label className="text-xs">
                      এই sale-এ commission (৳)
                      {_hint && <span className="ml-1 text-muted-foreground font-normal">{_hint}</span>}
                    </Label>
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="যেমন: 500"
                      value={form.agentCommission}
                      onChange={(e) => {
                        setCommissionAutoFilled(false);
                        setForm((f) => ({ ...f, agentCommission: e.target.value }));
                      }}
                      className="h-9"
                    />
                  </div>
                );
              })()}
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} />
            </div>
          </div>

          {/* Price summary */}
          {selectedProductIds.size > 0 && (
            <div className="flex items-center gap-3 px-3 py-2 bg-muted/20 border rounded-lg text-sm flex-wrap">
              {form.recipientType === "network"
                ? <Server className="h-4 w-4 text-indigo-500 shrink-0" />
                : <ShoppingCart className="h-4 w-4 text-muted-foreground shrink-0" />}
              <span className="text-muted-foreground">{selectedProductIds.size} product{selectedProductIds.size > 1 ? "s" : ""}</span>
              {form.recipientType === "network" ? (
                <span className="font-semibold text-indigo-700 ml-auto flex items-center gap-1">
                  <Server className="h-3.5 w-3.5" /> Internal Use — No Charge
                </span>
              ) : (
                <>
                  {freeCount > 0 && (
                    <span className="text-emerald-600 font-medium">
                      {freeCount} free
                    </span>
                  )}
                  <span className="font-semibold text-emerald-700 ml-auto">
                    Total: {fmtCurrency(paidTotal)}
                    {freeCount > 0 && (
                      <span className="text-muted-foreground font-normal text-xs ml-1">
                        (ছাড়: {fmtCurrency(totalSalePrice - paidTotal)})
                      </span>
                    )}
                  </span>
                </>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={bulkCreate.isPending || hasFiberError}>
              {bulkCreate.isPending
                ? "Saving..."
                : `Save (${selectedProductIds.size} product${selectedProductIds.size !== 1 ? "s" : ""})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
            const isSuperAdmin = isSuperAdminUser;
            const canSave = (amt > 0 || disc > 0) &&
              (!needsAcctFields || !amt || payDialog.accountNumber.trim().length > 0);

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
                      {fmtCurrency(payDialog.due)}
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
                        {METHOD_LABELS[m]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Account number + Transaction ID (non-cash only) */}
                {needsAcctFields && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label>Account Number *</Label>
                      <Input
                        placeholder={payDialog.method === "bank" ? "Bank account / routing number" : `${METHOD_LABELS[payDialog.method]} account number`}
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
                      {(employees ?? []).map((emp) => (
                        <SelectItem key={emp.id} value={String(emp.id)}>
                          {emp.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Notes */}
                <div className="space-y-1.5">
                  <Label>Notes (optional)</Label>
                  <Textarea rows={2} placeholder="বিশেষ কোনো তথ্য..."
                    value={payDialog.notes}
                    onChange={(e) => setPayDialog((d) => d ? { ...d, notes: e.target.value } : d)}
                  />
                </div>

                {/* Payment summary */}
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
              disabled={payCreate.isPending || (() => {
                if (!payDialog) return true;
                const amt = Number(payDialog.amount) || 0;
                const disc = Number(payDialog.discount) || 0;
                if (amt <= 0 && disc <= 0) return true;
                // Account number required only when there's a cash-transfer amount
                if (amt > 0 && payDialog.method !== "cash" && !payDialog.accountNumber.trim()) return true;
                return false;
              })()}
              onClick={async () => {
                if (!payDialog) return;
                try {
                  const amt = Number(payDialog.amount);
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
                  const totalCredited = amt + disc;
                  toast({ title: `${fmtCurrency(totalCredited)} credited ✓` });
                  refetchPayments();
                  setPayDialog(null);
                } catch (e: any) {
                  toast({ title: e?.error || "Error saving payment", variant: "destructive" });
                }
              }}
            >
              {payCreate.isPending ? "Saving..." : "Save Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Edit Assignment Dialog ── */}
      {editAssignment && (
        <EditAssignmentDialog
          assignment={editAssignment}
          onClose={() => setEditAssignment(null)}
          onSaved={() => { setEditAssignment(null); invalidate(); }}
          agents={activeAgents}
        />
      )}

      {/* Single Delete Confirm */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Assignment?</AlertDialogTitle>
            <AlertDialogDescription>
              Assignment record মুছে যাবে এবং product stock-এ ফিরে আসবে।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Group Delete Confirm */}
      <AlertDialog open={deleteGroup !== null} onOpenChange={(open) => !open && setDeleteGroup(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>সম্পূর্ণ entry delete করবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deleteGroup?.label}</strong>-এর সব{" "}
              <strong>{deleteGroup?.ids.length}টি</strong> assignment মুছে যাবে।
              সব product stock-এ ফিরে আসবে। এই কাজ undo করা যাবে না।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteGroup}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              সব Delete করুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
