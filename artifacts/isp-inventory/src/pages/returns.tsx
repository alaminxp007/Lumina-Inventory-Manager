import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { PackageX, Gift, Banknote, Users, Search, RotateCcw, CheckCircle2, UserX } from "lucide-react";

// Handed off to the Products page (see RETURN_INTAKE_KEY there) so it can
// auto-open the New Purchase Entry dialog pre-filled with this item.
const RETURN_INTAKE_KEY = "isp_pending_return_intake";

function authFetch(url: string, init?: RequestInit) {
  const token = localStorage.getItem("isp_token");
  return fetch(url, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
  }).then(async (r) => {
    if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error ?? "Request failed");
    if (r.status === 204) return null;
    return r.json();
  });
}

type PendingItem = {
  id: number;
  productId: number;
  product?: {
    id: number; name: string; brand?: string | null; model?: string | null;
    subCategory?: string | null; serialNumber?: string | null; macAddress?: string | null;
    category: "equipment" | "fiber"; categoryId?: number | null; subCategoryId?: number | null;
  };
  clientId: number | null;
  client?: { id: number; name: string; phone: string; address: string; status: string };
  saleType: "paid" | "free";
  amount: number | null;
  installDate: string;
  status: string;
};

type PendingReturns = {
  summary: { totalPending: number; freePending: number; paidPending: number; clientsWithPending: number };
  items: PendingItem[];
};

export default function ReturnsPage() {
  const { can } = useAuth();
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "free" | "paid">("all");

  const { data, isLoading } = useQuery<PendingReturns>({
    queryKey: ["assignments-returns-pending"],
    queryFn: () => authFetch("/api/assignments/returns/pending"),
  });

  // Hand the item off to the Products page's New Purchase Entry dialog —
  // pre-filled as a "used" intake — instead of silently flipping the
  // assignment back to in_stock. This gives the item a visible paper trail
  // (which client it came from) in the Purchase history.
  function handleMarkReturned(a: PendingItem) {
    if (!a.client || !a.product) return;
    sessionStorage.setItem(RETURN_INTAKE_KEY, JSON.stringify({
      assignmentId: a.id,
      clientName: a.client.name,
      clientPhone: a.client.phone,
      saleType: a.saleType,
      product: {
        name: a.product.name,
        brand: a.product.brand ?? null,
        model: a.product.model ?? null,
        category: a.product.category,
        categoryId: a.product.categoryId ?? null,
        subCategoryId: a.product.subCategoryId ?? null,
        serialNumber: a.product.serialNumber ?? null,
        macAddress: a.product.macAddress ?? null,
      },
    }));
    navigate("/products");
  }

  const items = data?.items ?? [];

  const filtered = useMemo(() => {
    return items.filter((a) => {
      if (filter !== "all" && a.saleType !== filter) return false;
      if (search) {
        const q = search.toLowerCase();
        const hay = `${a.client?.name ?? ""} ${a.client?.phone ?? ""} ${a.product?.name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, filter, search]);

  const grouped = useMemo(() => {
    const map = new Map<number, { client: PendingItem["client"]; items: PendingItem[] }>();
    for (const a of filtered) {
      const key = a.clientId ?? 0;
      if (!map.has(key)) map.set(key, { client: a.client, items: [] });
      map.get(key)!.items.push(a);
    }
    return Array.from(map.values());
  }, [filtered]);

  const canEdit = can("assignments", "edit");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><PackageX className="h-6 w-6 text-muted-foreground" />Product Returns</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Equipment still marked as assigned to clients whose connection has been deactivated — collect these back.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-card border rounded-xl p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-wide"><PackageX className="h-3.5 w-3.5" />Pending Returns</div>
          {isLoading ? <Skeleton className="h-7 w-12 mt-2" /> : <p className="text-2xl font-bold mt-1">{data?.summary.totalPending ?? 0}</p>}
        </div>
        <div className="bg-card border rounded-xl p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-wide"><Gift className="h-3.5 w-3.5" />Free Items to Collect</div>
          {isLoading ? <Skeleton className="h-7 w-12 mt-2" /> : <p className="text-2xl font-bold mt-1 text-amber-600">{data?.summary.freePending ?? 0}</p>}
        </div>
        <div className="bg-card border rounded-xl p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-wide"><Banknote className="h-3.5 w-3.5" />Paid Items to Return</div>
          {isLoading ? <Skeleton className="h-7 w-12 mt-2" /> : <p className="text-2xl font-bold mt-1">{data?.summary.paidPending ?? 0}</p>}
        </div>
        <div className="bg-card border rounded-xl p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-wide"><Users className="h-3.5 w-3.5" />Inactive Clients Affected</div>
          {isLoading ? <Skeleton className="h-7 w-12 mt-2" /> : <p className="text-2xl font-bold mt-1">{data?.summary.clientsWithPending ?? 0}</p>}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search client, phone or product..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8 w-64" />
        </div>
        <div className="flex gap-1 bg-muted rounded-lg p-1">
          {([
            { key: "all", label: "All" },
            { key: "free", label: "Free items" },
            { key: "paid", label: "Paid items" },
          ] as const).map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`text-xs font-medium px-3 py-1.5 rounded-md transition-colors ${
                filter === f.key ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped list */}
      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : grouped.length === 0 ? (
        <div className="bg-card border rounded-xl py-16 text-center text-muted-foreground">
          <CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-40 text-emerald-500" />
          Nothing pending — every deactivated client's equipment has been collected.
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map((g) => (
            <div key={g.client?.id ?? "unknown"} className="bg-card border rounded-xl overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-4 py-3 bg-muted/30 border-b">
                <div className="flex items-center gap-2">
                  <UserX className="h-4 w-4 text-muted-foreground" />
                  {g.client ? (
                    <Link href={`/clients/${g.client.id}`} className="font-semibold hover:underline">{g.client.name}</Link>
                  ) : (
                    <span className="font-semibold text-muted-foreground">Unknown client</span>
                  )}
                  {g.client?.phone && <span className="text-xs text-muted-foreground">· {g.client.phone}</span>}
                  <Badge variant="secondary" className="text-xs">inactive</Badge>
                </div>
                <span className="text-xs text-muted-foreground">{g.items.length} item{g.items.length > 1 ? "s" : ""} to collect</span>
              </div>
              <div className="divide-y">
                {g.items.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{a.product?.name ?? "-"}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {a.product?.subCategory ?? a.product?.category} {a.product?.serialNumber ? `· ${a.product.serialNumber}` : ""} · installed {a.installDate}
                        </div>
                      </div>
                      {a.saleType === "free" ? (
                        <Badge className="text-xs bg-amber-100 text-amber-800 border-amber-200 gap-1 shrink-0"><Gift className="h-3 w-3" />Free — collect</Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs gap-1 shrink-0"><Banknote className="h-3 w-3" />Paid</Badge>
                      )}
                    </div>
                    {canEdit && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5 shrink-0"
                        onClick={() => handleMarkReturned(a)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />Mark Returned
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
