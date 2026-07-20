import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Route, Phone, Navigation, CheckCircle2, MapPin, Home,
  AlignLeft, ChevronDown, AlertTriangle, ClipboardList, ArrowLeft,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

// ── auth fetch ─────────────────────────────────────────────────────────────
function authFetch(url: string, opts: RequestInit = {}) {
  const token = localStorage.getItem("isp_token");
  return fetch(url, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.headers ?? {}),
    },
  });
}

// ── types ──────────────────────────────────────────────────────────────────
type Location = { id: number; name: string; level: string; parentId: number | null };
type CashClient = {
  id: number; name: string; clientCode: string | null; pppoeId: string | null;
  phone: string; monthlyBill: number | null; package: string | null;
  address: string | null;
  isCashCollection: boolean; collectionSequence: number | null;
  landmark: string | null; floorFlat: string | null;
  googlePlusCode: string | null; collectionNotes: string | null;
};
type Bill = { clientId: number; amount: string; status: "unpaid" | "paid" };

const NONE = "__none__";

function mapsUrl(client: CashClient): string {
  // Street addresses are geocoded reliably by Google Maps; Plus Codes are
  // more precise when correct but easy to enter wrong.  So: prefer address,
  // fall back to Plus Code, fall back to landmark.
  //
  // Use the Directions URL (/dir/) — field agents need turn-by-turn routes,
  // not just a map view.  The `destination` param handles both text addresses
  // and Plus Codes cleanly without mixing them.
  let destination: string;

  if (client.address) {
    // Include the landmark as extra context so Maps has two signals to
    // narrow down the exact spot when it exists.
    destination = client.landmark
      ? `${client.address}, ${client.landmark}`
      : client.address;
  } else if (client.googlePlusCode) {
    destination = client.googlePlusCode;
  } else {
    destination = [client.floorFlat, client.landmark].filter(Boolean).join(", ");
  }

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

// ── component ──────────────────────────────────────────────────────────────
export default function CashCollectionField() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [thanaId,   setThanaId]   = useState<string>(NONE);
  const [zoneId,    setZoneId]    = useState<string>(NONE);
  const [subZoneId, setSubZoneId] = useState<string>(NONE);
  const [tjBoxId,   setTjBoxId]   = useState<string>(NONE);

  // ── locations ──────────────────────────────────────────────────────────
  const { data: locations = [] } = useQuery<Location[]>({
    queryKey: ["cc-locations"],
    queryFn: () => authFetch("/api/cash-collection/locations").then((r) => r.json()),
  });

  const allThanas   = locations.filter((l) => l.level === "thana");
  const allZones    = thanaId   !== NONE ? locations.filter((l) => l.level === "zone"     && l.parentId === Number(thanaId))   : [];
  const allSubZones = zoneId    !== NONE ? locations.filter((l) => l.level === "sub_zone" && l.parentId === Number(zoneId))    : [];
  const allTjBoxes  = subZoneId !== NONE ? locations.filter((l) => l.level === "tj_box"   && l.parentId === Number(subZoneId)) : [];

  // ── clients ────────────────────────────────────────────────────────────
  const filterActive = thanaId !== NONE;
  const params = new URLSearchParams({ cashOnly: "true" });
  if (thanaId   !== NONE) params.set("thanaId",   thanaId);
  if (zoneId    !== NONE) params.set("zoneId",    zoneId);
  if (subZoneId !== NONE) params.set("subZoneId", subZoneId);
  if (tjBoxId   !== NONE) params.set("tjBoxId",   tjBoxId);

  const { data: clients = [], isLoading } = useQuery<CashClient[]>({
    queryKey: ["cc-field-clients", thanaId, zoneId, subZoneId, tjBoxId],
    queryFn: () => authFetch(`/api/cash-collection/clients?${params}`).then((r) => r.json()),
    enabled: filterActive,
  });

  const currentMonth = new Date().toISOString().slice(0, 7);
  const { data: bills = [] } = useQuery<Bill[]>({
    queryKey: ["cc-field-bills", currentMonth],
    queryFn: () => authFetch(`/api/bills?month=${currentMonth}`).then((r) => r.json()),
  });
  const billMap = new Map(bills.map((b) => [b.clientId, b]));

  // ── today's already-collected IDs (persists across page refresh) ───────
  const { data: collectedTodayIds = [] } = useQuery<number[]>({
    queryKey: ["cc-collected-today"],
    queryFn: () => authFetch("/api/cash-collection/collected-today").then((r) => r.json()),
    staleTime: 30_000,
  });

  // ── mark collected mutation ────────────────────────────────────────────
  const collectMutation = useMutation({
    mutationFn: (clientId: number) =>
      authFetch(`/api/cash-collection/clients/${clientId}/collect`, { method: "POST" }).then((r) => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cc-collected-today"] });
      toast({ title: "Collected ✓", description: "Logged to server." });
    },
    onError: () => toast({ title: "Failed to log", variant: "destructive" }),
  });

  const collectedSet = new Set(collectedTodayIds);

  const sorted  = [...clients].sort((a, b) => (a.collectionSequence ?? 999) - (b.collectionSequence ?? 999));
  const pending = sorted.filter((c) => !collectedSet.has(c.id));
  const done    = sorted.filter((c) =>  collectedSet.has(c.id));
  const progress = sorted.length > 0 ? Math.round((done.length / sorted.length) * 100) : 0;

  return (
    <div className="max-w-lg mx-auto space-y-4 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Route className="h-5 w-5 text-blue-600" /> On-Field Assistant
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">Cash collection checklist</p>
        </div>
        <Link href="/cash-collection" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-3.5 w-3.5" /> Admin View
        </Link>
      </div>

      {/* Location Selectors */}
      <div className="bg-card border rounded-xl p-3 space-y-2">
        <Select value={thanaId} onValueChange={(v) => { setThanaId(v); setZoneId(NONE); setSubZoneId(NONE); setTjBoxId(NONE); }}>
          <SelectTrigger className="h-9"><SelectValue placeholder="Select Thana" /></SelectTrigger>
          <SelectContent>
            {allThanas.map((l) => <SelectItem key={l.id} value={String(l.id)}>{l.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {thanaId !== NONE && allZones.length > 0 && (
          <Select value={zoneId} onValueChange={(v) => { setZoneId(v); setSubZoneId(NONE); setTjBoxId(NONE); }}>
            <SelectTrigger className="h-9"><SelectValue placeholder="Select Zone (optional)" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>— All zones —</SelectItem>
              {allZones.map((l) => <SelectItem key={l.id} value={String(l.id)}>{l.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {zoneId !== NONE && allSubZones.length > 0 && (
          <Select value={subZoneId} onValueChange={(v) => { setSubZoneId(v); setTjBoxId(NONE); }}>
            <SelectTrigger className="h-9"><SelectValue placeholder="Select Sub-Zone (optional)" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>— All sub-zones —</SelectItem>
              {allSubZones.map((l) => <SelectItem key={l.id} value={String(l.id)}>{l.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {subZoneId !== NONE && allTjBoxes.length > 0 && (
          <Select value={tjBoxId} onValueChange={setTjBoxId}>
            <SelectTrigger className="h-9"><SelectValue placeholder="Select TJ/Box (optional)" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>— All TJ/Boxes —</SelectItem>
              {allTjBoxes.map((l) => <SelectItem key={l.id} value={String(l.id)}>{l.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Progress bar */}
      {sorted.length > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{done.length} of {sorted.length} collected today</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {!filterActive && (
        <div className="text-center py-16 text-muted-foreground text-sm">
          <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-30" />
          Select a Thana to start your collection route.
        </div>
      )}

      {filterActive && isLoading && (
        <div className="text-center py-12 text-muted-foreground text-sm animate-pulse">Loading route…</div>
      )}

      {filterActive && !isLoading && sorted.length === 0 && (
        <div className="text-center py-12 text-muted-foreground text-sm">
          No cash collection clients in this area.
        </div>
      )}

      {/* Pending clients */}
      {pending.length > 0 && (
        <div className="space-y-3">
          {pending.map((c) => (
            <ClientCard
              key={c.id}
              client={c}
              bill={billMap.get(c.id)}
              onCollect={() => collectMutation.mutate(c.id)}
              isCollecting={collectMutation.isPending}
            />
          ))}
        </div>
      )}

      {/* Completed */}
      {done.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Collected today ({done.length})
          </p>
          {done.map((c) => (
            <div key={c.id} className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-3 opacity-70">
              <span className="text-2xl font-black text-emerald-500 w-8 text-center shrink-0">{c.collectionSequence ?? "—"}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold line-through text-muted-foreground">{c.name}</p>
                <p className="text-xs text-muted-foreground">{c.phone}</p>
              </div>
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
            </div>
          ))}
        </div>
      )}

      {/* All done banner */}
      {sorted.length > 0 && done.length === sorted.length && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
          <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-1" />
          <p className="font-semibold text-emerald-700">All collections done!</p>
          <p className="text-xs text-muted-foreground">সব বাড়িতে বিল সংগ্রহ সম্পন্ন হয়েছে।</p>
        </div>
      )}
    </div>
  );
}

// ── Client Card ────────────────────────────────────────────────────────────
function ClientCard({
  client: c,
  bill,
  onCollect,
  isCollecting,
}: {
  client: CashClient;
  bill?: Bill;
  onCollect: () => void;
  isCollecting: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const missingLandmark = !c.landmark;

  return (
    <div className="bg-card border rounded-xl shadow-sm overflow-hidden">
      {/* Top row */}
      <div className="flex gap-3 p-3">
        {/* Sequence number */}
        <div className="flex flex-col items-center justify-center w-10 shrink-0">
          <span className="text-3xl font-black text-blue-600 leading-none">{c.collectionSequence ?? "?"}</span>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="font-bold text-base leading-tight">{c.name}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {c.clientCode && <span className="mr-2">{c.clientCode}</span>}
            {c.pppoeId && <span>{c.pppoeId}</span>}
          </p>
          <p className="text-xs font-medium mt-1">{c.phone}</p>
          {c.floorFlat && (
            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
              <Home className="h-3 w-3 shrink-0" /> {c.floorFlat}
            </p>
          )}
          {c.address && (
            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
              <MapPin className="h-3 w-3 shrink-0" /> {c.address}
            </p>
          )}
          {c.package && (
            <p className="text-xs text-muted-foreground mt-0.5">📦 {c.package}</p>
          )}
          {bill ? (
            bill.status === "paid"
              ? <p className="text-xs font-semibold text-emerald-700 mt-0.5">✓ Paid ৳{Number(bill.amount).toLocaleString()}{c.monthlyBill != null ? ` / ৳${Number(c.monthlyBill).toLocaleString()} monthly` : ""}</p>
              : <p className="text-xs font-semibold text-amber-600 mt-0.5">Due ৳{Number(bill.amount).toLocaleString()}{c.monthlyBill != null ? ` / ৳${Number(c.monthlyBill).toLocaleString()} monthly` : ""}</p>
          ) : c.monthlyBill != null ? (
            <p className="text-xs font-semibold text-blue-700 mt-0.5">Monthly ৳{Number(c.monthlyBill).toLocaleString()}</p>
          ) : null}
        </div>

        {/* Expand toggle */}
        <button onClick={() => setExpanded((v) => !v)} className="text-muted-foreground shrink-0 mt-0.5">
          <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
        </button>
      </div>

      {/* Landmark — always visible */}
      <div className={`mx-3 mb-2 rounded-md px-2 py-1.5 flex items-start gap-1.5 text-xs ${missingLandmark ? "bg-red-50 border border-red-200 text-red-700" : "bg-amber-50 border border-amber-200 text-amber-800"}`}>
        {missingLandmark ? (
          <><AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" /> <span className="italic">No landmark set — contact manager</span></>
        ) : (
          <><MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" /> {c.landmark}</>
        )}
      </div>

      {/* Expanded: collection notes */}
      {expanded && c.collectionNotes && (
        <div className="mx-3 mb-2 rounded-md bg-muted/40 px-2 py-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
          <AlignLeft className="h-3.5 w-3.5 shrink-0 mt-0.5" /> {c.collectionNotes}
        </div>
      )}

      {/* Action buttons */}
      <div className="grid grid-cols-3 border-t divide-x">
        <a
          href={`tel:${c.phone}`}
          className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-blue-600 hover:bg-blue-50 transition-colors"
        >
          <Phone className="h-4 w-4" /> Call
        </a>
        <a
          href={mapsUrl(c)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-violet-600 hover:bg-violet-50 transition-colors"
        >
          <Navigation className="h-4 w-4" /> Navigate
        </a>
        <button
          onClick={onCollect}
          disabled={isCollecting}
          className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors disabled:opacity-50"
        >
          <CheckCircle2 className="h-4 w-4" /> Collected
        </button>
      </div>
    </div>
  );
}
