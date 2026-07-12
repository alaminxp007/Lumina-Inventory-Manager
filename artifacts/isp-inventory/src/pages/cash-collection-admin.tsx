import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Route, GripVertical, Pencil, Check, X, Phone, MapPin,
  AlignLeft, Home, Smartphone, UserCheck, UserX, ChevronDown,
} from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

// ── auth fetch helper ─────────────────────────────────────────────────────────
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

// ── types ─────────────────────────────────────────────────────────────────────
type Location = { id: number; name: string; level: string; parentId: number | null };
type CashClient = {
  id: number; name: string; clientCode: string | null; pppoeId: string | null;
  phone: string; monthlyBill: number | null; package: string | null;
  address: string | null;
  thanaId: number | null; locationZoneId: number | null;
  locationSubZoneId: number | null; tjBoxId: number | null;
  isCashCollection: boolean; collectionSequence: number | null;
  landmark: string | null; floorFlat: string | null;
  googlePlusCode: string | null; collectionNotes: string | null;
};
type Bill = { clientId: number; amount: string; status: "unpaid" | "paid" };
type Employee = { id: number; name: string; phone: string; role: string };
type Assignment = {
  id: number; locationId: number; collectorId: number;
  collectorName: string | null; collectorPhone: string | null;
  collectorRole: string | null; assignedAt: string;
} | null;

const NONE = "__none__";

// ── component ─────────────────────────────────────────────────────────────────
export default function CashCollectionAdmin() {
  const { toast } = useToast();
  const qc = useQueryClient();

  // filter state
  const [thanaId,   setThanaId]   = useState<string>(NONE);
  const [zoneId,    setZoneId]    = useState<string>(NONE);
  const [subZoneId, setSubZoneId] = useState<string>(NONE);
  const [tjBoxId,   setTjBoxId]   = useState<string>(NONE);

  // collector assign UI
  const [showCollectorPicker, setShowCollectorPicker] = useState(false);
  const [pickedCollectorId,   setPickedCollectorId]   = useState<string>(NONE);

  // inline edit state
  const [editId, setEditId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<Partial<CashClient>>({});

  // drag state
  const [dragId, setDragId] = useState<number | null>(null);

  // The "active" location for assignment = tjBoxId if set, else subZoneId, else zoneId, else thanaId
  const activeLocationId = tjBoxId !== NONE ? tjBoxId
    : subZoneId !== NONE ? subZoneId
    : zoneId !== NONE ? zoneId
    : thanaId !== NONE ? thanaId
    : NONE;

  // ── data queries ──────────────────────────────────────────────────────────
  const { data: locations = [] } = useQuery<Location[]>({
    queryKey: ["cc-locations"],
    queryFn: () => authFetch("/api/cash-collection/locations").then((r) => r.json()),
  });

  const { data: employees = [] } = useQuery<Employee[]>({
    queryKey: ["cc-employees"],
    queryFn: () => authFetch("/api/cash-collection/employees").then((r) => r.json()),
  });

  const { data: assignment = null } = useQuery<Assignment>({
    queryKey: ["cc-assignment", activeLocationId],
    queryFn: () =>
      authFetch(`/api/cash-collection/assignments?locationId=${activeLocationId}`).then((r) => r.json()),
    enabled: activeLocationId !== NONE,
  });

  const allThanas   = locations.filter((l) => l.level === "thana");
  const allZones    = thanaId   !== NONE ? locations.filter((l) => l.level === "zone"     && l.parentId === Number(thanaId))   : [];
  const allSubZones = zoneId    !== NONE ? locations.filter((l) => l.level === "sub_zone" && l.parentId === Number(zoneId))    : [];
  const allTjBoxes  = subZoneId !== NONE ? locations.filter((l) => l.level === "tj_box"   && l.parentId === Number(subZoneId)) : [];

  const filterActive = activeLocationId !== NONE;

  const params = new URLSearchParams();
  if (thanaId   !== NONE) params.set("thanaId",   thanaId);
  if (zoneId    !== NONE) params.set("zoneId",    zoneId);
  if (subZoneId !== NONE) params.set("subZoneId", subZoneId);
  if (tjBoxId   !== NONE) params.set("tjBoxId",   tjBoxId);

  const { data: clients = [], isLoading } = useQuery<CashClient[]>({
    queryKey: ["cc-clients", thanaId, zoneId, subZoneId, tjBoxId],
    queryFn: () => authFetch(`/api/cash-collection/clients?${params}`).then((r) => r.json()),
    enabled: filterActive,
  });

  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  const { data: bills = [] } = useQuery<Bill[]>({
    queryKey: ["cc-bills", currentMonth],
    queryFn: () => authFetch(`/api/bills?month=${currentMonth}`).then((r) => r.json()),
  });
  const billMap = new Map(bills.map((b) => [b.clientId, b]));

  // ── mutations ─────────────────────────────────────────────────────────────
  const invalidate = () => qc.invalidateQueries({ queryKey: ["cc-clients"] });

  const patchClient = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<CashClient> }) =>
      authFetch(`/api/cash-collection/clients/${id}`, { method: "PATCH", body: JSON.stringify(data) }).then((r) => r.json()),
    onSuccess: () => { invalidate(); toast({ title: "Saved" }); setEditId(null); },
    onError: () => toast({ title: "Save failed", variant: "destructive" }),
  });

  const bulkSequence = useMutation({
    mutationFn: (items: { id: number; sequence: number }[]) =>
      authFetch("/api/cash-collection/sequence", { method: "PATCH", body: JSON.stringify({ items }) }).then((r) => r.json()),
    onSuccess: () => { invalidate(); toast({ title: "Order saved" }); },
  });

  const assignCollector = useMutation({
    mutationFn: ({ locationId, collectorId }: { locationId: number; collectorId: number | null }) =>
      authFetch("/api/cash-collection/assignments", {
        method: "POST",
        body: JSON.stringify({ locationId, collectorId }),
      }).then((r) => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cc-assignment"] });
      setShowCollectorPicker(false);
      setPickedCollectorId(NONE);
      toast({ title: "Collector assigned ✓" });
    },
    onError: () => toast({ title: "Assignment failed", variant: "destructive" }),
  });

  // ── inline edit helpers ───────────────────────────────────────────────────
  function startEdit(c: CashClient) {
    setEditId(c.id);
    setEditForm({
      isCashCollection: c.isCashCollection,
      landmark: c.landmark ?? "",
      floorFlat: c.floorFlat ?? "",
      googlePlusCode: c.googlePlusCode ?? "",
      collectionNotes: c.collectionNotes ?? "",
    });
  }

  function saveEdit(id: number) { patchClient.mutate({ id, data: editForm }); }

  // ── drag-and-drop sequence ────────────────────────────────────────────────
  const cashClients = clients.filter((c) => c.isCashCollection).sort((a, b) => (a.collectionSequence ?? 999) - (b.collectionSequence ?? 999));

  function handleDrop(targetId: number) {
    if (dragId == null || dragId === targetId) return;
    const ids = cashClients.map((c) => c.id);
    const from = ids.indexOf(dragId);
    const to   = ids.indexOf(targetId);
    const reordered = [...ids];
    reordered.splice(from, 1);
    reordered.splice(to, 0, dragId);
    bulkSequence.mutate(reordered.map((id, idx) => ({ id, sequence: idx + 1 })));
  }

  function toggleCash(c: CashClient) {
    patchClient.mutate({ id: c.id, data: { isCashCollection: !c.isCashCollection } });
  }

  const nonCashClients = clients.filter((c) => !c.isCashCollection);

  // ── active location label ─────────────────────────────────────────────────
  const activeLocationName = activeLocationId !== NONE
    ? locations.find((l) => l.id === Number(activeLocationId))?.name ?? ""
    : "";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Route className="h-6 w-6 text-blue-600" /> Cash Collection Manager
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Set collection routes, sequences, landmarks and notes for field collectors.
          </p>
        </div>
        <Link href="/cash-collection/field" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 transition-colors shrink-0">
          <Smartphone className="h-4 w-4" /> Field View
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-card border rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Thana</Label>
            <Select value={thanaId} onValueChange={(v) => { setThanaId(v); setZoneId(NONE); setSubZoneId(NONE); setTjBoxId(NONE); setShowCollectorPicker(false); }}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select Thana" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>— All —</SelectItem>
                {allThanas.map((l) => <SelectItem key={l.id} value={String(l.id)}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Zone</Label>
            <Select value={zoneId} onValueChange={(v) => { setZoneId(v); setSubZoneId(NONE); setTjBoxId(NONE); setShowCollectorPicker(false); }} disabled={thanaId === NONE}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select Zone" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>— All —</SelectItem>
                {allZones.map((l) => <SelectItem key={l.id} value={String(l.id)}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Sub-Zone</Label>
            <Select value={subZoneId} onValueChange={(v) => { setSubZoneId(v); setTjBoxId(NONE); setShowCollectorPicker(false); }} disabled={zoneId === NONE}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select Sub-Zone" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>— All —</SelectItem>
                {allSubZones.map((l) => <SelectItem key={l.id} value={String(l.id)}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">TJ/Box</Label>
            <Select value={tjBoxId} onValueChange={(v) => { setTjBoxId(v); setShowCollectorPicker(false); }} disabled={subZoneId === NONE}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select TJ/Box" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>— All —</SelectItem>
                {allTjBoxes.map((l) => <SelectItem key={l.id} value={String(l.id)}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Assigned Collector Strip */}
        {filterActive && (
          <div className="border-t pt-3">
            {assignment ? (
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  <div>
                    <span className="text-sm font-semibold text-emerald-700">{assignment.collectorName}</span>
                    {assignment.collectorPhone && (
                      <span className="text-xs text-muted-foreground ml-2">{assignment.collectorPhone}</span>
                    )}
                    <span className="text-xs text-muted-foreground ml-2">— assigned collector for <strong>{activeLocationName}</strong></span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm" variant="outline" className="h-7 text-xs"
                    onClick={() => { setShowCollectorPicker((v) => !v); setPickedCollectorId(String(assignment.collectorId)); }}
                  >
                    <Pencil className="h-3 w-3 mr-1" /> Change
                  </Button>
                  <Button
                    size="sm" variant="ghost" className="h-7 text-xs text-destructive hover:text-destructive"
                    onClick={() => assignCollector.mutate({ locationId: Number(activeLocationId), collectorId: null })}
                    disabled={assignCollector.isPending}
                  >
                    <UserX className="h-3 w-3 mr-1" /> Remove
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <UserX className="h-4 w-4" />
                  <span>No collector assigned for <strong className="text-foreground">{activeLocationName}</strong></span>
                </div>
                <Button
                  size="sm" variant="outline" className="h-7 text-xs"
                  onClick={() => setShowCollectorPicker((v) => !v)}
                >
                  <UserCheck className="h-3 w-3 mr-1" /> Assign Collector
                  <ChevronDown className={`h-3 w-3 ml-1 transition-transform ${showCollectorPicker ? "rotate-180" : ""}`} />
                </Button>
              </div>
            )}

            {/* Collector picker dropdown */}
            {showCollectorPicker && (
              <div className="mt-3 flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Select Employee</Label>
                  <Select value={pickedCollectorId} onValueChange={setPickedCollectorId}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Choose a collector…" /></SelectTrigger>
                    <SelectContent>
                      {employees.map((e) => (
                        <SelectItem key={e.id} value={String(e.id)}>
                          {e.name}
                          <span className="ml-1.5 text-xs text-muted-foreground">({e.role})</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  size="sm" className="h-8 px-4"
                  disabled={pickedCollectorId === NONE || assignCollector.isPending}
                  onClick={() => assignCollector.mutate({ locationId: Number(activeLocationId), collectorId: Number(pickedCollectorId) })}
                >
                  <Check className="h-3.5 w-3.5 mr-1" /> Confirm
                </Button>
                <Button size="sm" variant="ghost" className="h-8" onClick={() => setShowCollectorPicker(false)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {!filterActive && (
        <div className="text-center py-16 text-muted-foreground text-sm">
          <MapPin className="h-8 w-8 mx-auto mb-2 opacity-30" />
          Select a Thana above to load clients.
        </div>
      )}

      {filterActive && isLoading && (
        <div className="text-center py-12 text-muted-foreground text-sm animate-pulse">Loading clients…</div>
      )}

      {filterActive && !isLoading && clients.length === 0 && (
        <div className="text-center py-16 text-muted-foreground text-sm">No clients found for this filter.</div>
      )}

      {/* Cash Collection Clients — drag-to-reorder */}
      {cashClients.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-blue-700 flex items-center gap-1.5">
            <Route className="h-4 w-4" /> Cash Collection Route ({cashClients.length} clients)
            <span className="text-xs font-normal text-muted-foreground ml-1">— drag to reorder</span>
          </h2>
          <div className="space-y-2">
            {cashClients.map((c) => (
              <div
                key={c.id}
                draggable
                onDragStart={() => setDragId(c.id)}
                onDragEnd={() => setDragId(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(c.id)}
                className={`bg-card border rounded-lg transition-opacity ${dragId === c.id ? "opacity-40" : ""}`}
              >
                <div className="flex items-start gap-3 p-3">
                  {/* Sequence + drag handle */}
                  <div className="flex flex-col items-center gap-1 shrink-0 cursor-grab active:cursor-grabbing mt-0.5">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-2xl font-black text-blue-600 leading-none">{c.collectionSequence ?? "—"}</span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    {editId === c.id ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="text-xs">Landmark</Label>
                            <Input className="h-7 text-sm" value={editForm.landmark ?? ""} onChange={(e) => setEditForm((f) => ({ ...f, landmark: e.target.value }))} placeholder="e.g. Beside Mayer Doa shop" />
                          </div>
                          <div>
                            <Label className="text-xs">Floor / Flat</Label>
                            <Input className="h-7 text-sm" value={editForm.floorFlat ?? ""} onChange={(e) => setEditForm((f) => ({ ...f, floorFlat: e.target.value }))} placeholder="e.g. 3rd Floor, Flat-3B" />
                          </div>
                          <div>
                            <Label className="text-xs">Google Plus Code (optional)</Label>
                            <Input className="h-7 text-sm" value={editForm.googlePlusCode ?? ""} onChange={(e) => setEditForm((f) => ({ ...f, googlePlusCode: e.target.value }))} placeholder="e.g. CFXG+QF Dhaka" />
                          </div>
                          <div>
                            <Label className="text-xs">Collection Notes</Label>
                            <Input className="h-7 text-sm" value={editForm.collectionNotes ?? ""} onChange={(e) => setEditForm((f) => ({ ...f, collectionNotes: e.target.value }))} placeholder="e.g. Call before arriving" />
                          </div>
                        </div>
                        <div className="flex gap-2 pt-1">
                          <Button size="sm" className="h-7 px-3 text-xs" onClick={() => saveEdit(c.id)} disabled={patchClient.isPending}>
                            <Check className="h-3 w-3 mr-1" /> Save
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 px-3 text-xs" onClick={() => setEditId(null)}>
                            <X className="h-3 w-3 mr-1" /> Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm">{c.name}</span>
                          {c.clientCode && <span className="text-xs text-muted-foreground">{c.clientCode}</span>}
                          <span className="text-xs text-muted-foreground flex items-center gap-0.5"><Phone className="h-3 w-3" />{c.phone}</span>
                          {c.package && (
                            <span className="text-xs text-muted-foreground bg-muted border rounded px-1.5 py-0.5">📦 {c.package}</span>
                          )}
                          {c.monthlyBill != null && (
                            <span className="text-xs text-blue-700 font-medium">৳{Number(c.monthlyBill).toLocaleString()}/mo</span>
                          )}
                          {(() => {
                            const bill = billMap.get(c.id);
                            if (!bill) return null;
                            return bill.status === "paid"
                              ? <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5">✓ Paid ৳{Number(bill.amount).toLocaleString()}</span>
                              : <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">Due ৳{Number(bill.amount).toLocaleString()}</span>;
                          })()}
                        </div>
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
                        {c.landmark && (
                          <p className="text-xs mt-0.5 bg-amber-50 border border-amber-200 text-amber-800 rounded px-2 py-0.5 flex items-center gap-1 w-fit">
                            <MapPin className="h-3 w-3 shrink-0" /> {c.landmark}
                          </p>
                        )}
                        {c.collectionNotes && (
                          <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                            <AlignLeft className="h-3 w-3 shrink-0" /> {c.collectionNotes}
                          </p>
                        )}
                        {!c.landmark && !c.floorFlat && (
                          <p className="text-xs text-muted-foreground/60 italic mt-0.5">No landmark set</p>
                        )}
                      </>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <Switch checked={c.isCashCollection} onCheckedChange={() => toggleCash(c)} title="Toggle cash collection" />
                    {editId !== c.id && (
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => startEdit(c)}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Non-cash clients — toggle them on */}
      {nonCashClients.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground flex items-center gap-1.5">
            Other Clients in Area ({nonCashClients.length})
            <span className="text-xs font-normal ml-1">— toggle to add to cash collection route</span>
          </h2>
          <div className="space-y-1.5">
            {nonCashClients.map((c) => (
              <div key={c.id} className="bg-card border rounded-lg px-3 py-2 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{c.name}</span>
                    {c.clientCode && <span className="text-xs text-muted-foreground">{c.clientCode}</span>}
                    <span className="text-xs text-muted-foreground">{c.phone}</span>
                  </div>
                </div>
                <Switch checked={false} onCheckedChange={() => toggleCash(c)} title="Add to cash collection" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
