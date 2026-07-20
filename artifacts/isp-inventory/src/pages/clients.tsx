import { useState } from "react";
import {
  useListClients,
  useCreateClient,
  useUpdateClient,
  useDeleteClient,
  useListLocations,
  getListClientsQueryKey,
} from "@workspace/api-client-react";
import type { Client, Location } from "@workspace/api-client-react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Pencil, Trash2, Users, Search, Building2, User, MapPin, Loader2 } from "lucide-react";
import { Link } from "wouter";
import { ClientsSummary } from "@/components/clients-summary";

type PkgOption = { id: number; name: string; price: number };
function usePackages() {
  return useQuery<PkgOption[]>({
    queryKey: ["packages"] as any,
    queryFn: () => {
      const token = localStorage.getItem("isp_token");
      return fetch("/api/packages", { headers: token ? { Authorization: `Bearer ${token}` } : {} })
        .then((r) => r.json())
        .then((d) => (Array.isArray(d) ? d : []));
    },
  });
}

type CForm = {
  name: string; clientCode: string; pppoeId: string; package: string; monthlyBill: string;
  phone: string; address: string; email: string; zone: string; subZone: string; tjBox: string;
  districtId: string; thanaId: string; locationZoneId: string; locationSubZoneId: string; tjBoxId: string;
  latitude: string; longitude: string;
  connectionId: string; status: string; isCompany: boolean;
};
const emptyForm: CForm = {
  name: "", clientCode: "", pppoeId: "", package: "", monthlyBill: "",
  phone: "", address: "", email: "", zone: "", subZone: "", tjBox: "",
  districtId: "", thanaId: "", locationZoneId: "", locationSubZoneId: "", tjBoxId: "",
  latitude: "", longitude: "",
  connectionId: "", status: "active", isCompany: false,
};

// Cascading District > Thana > Zone > Sub-Zone > TJ/Box picker for company
// clients. Each level is a plain select filtered by the parent's selection.
function LocationCascade({ form, setForm }: { form: CForm; setForm: (f: CForm) => void }) {
  const { data: allLocations } = useListLocations({});
  const locations = allLocations ?? [];
  const byParent = (parentId: number | null) =>
    locations.filter((l) => (parentId === null ? l.parentId == null : l.parentId === parentId));

  const districtId = form.districtId ? Number(form.districtId) : null;
  const thanaId = form.thanaId ? Number(form.thanaId) : null;
  const zoneId = form.locationZoneId ? Number(form.locationZoneId) : null;
  const subZoneId = form.locationSubZoneId ? Number(form.locationSubZoneId) : null;

  const districts = byParent(null);
  const thanas = districtId ? byParent(districtId) : [];
  const zones = thanaId ? byParent(thanaId) : [];
  const subZones = zoneId ? byParent(zoneId) : [];
  const tjBoxes = subZoneId ? byParent(subZoneId) : [];

  const levels: { label: string; value: string; options: Location[]; onChange: (v: string) => void; disabled: boolean }[] = [
    { label: "District", value: form.districtId, options: districts, disabled: false,
      onChange: (v) => setForm({ ...form, districtId: v, thanaId: "", locationZoneId: "", locationSubZoneId: "", tjBoxId: "" }) },
    { label: "Thana", value: form.thanaId, options: thanas, disabled: !districtId,
      onChange: (v) => setForm({ ...form, thanaId: v, locationZoneId: "", locationSubZoneId: "", tjBoxId: "" }) },
    { label: "Zone", value: form.locationZoneId, options: zones, disabled: !thanaId,
      onChange: (v) => setForm({ ...form, locationZoneId: v, locationSubZoneId: "", tjBoxId: "" }) },
    { label: "Sub-Zone", value: form.locationSubZoneId, options: subZones, disabled: !zoneId,
      onChange: (v) => setForm({ ...form, locationSubZoneId: v, tjBoxId: "" }) },
    { label: "TJ/Box", value: form.tjBoxId, options: tjBoxes, disabled: !subZoneId,
      onChange: (v) => setForm({ ...form, tjBoxId: v }) },
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {levels.map((l) => (
        <div className="space-y-1" key={l.label}>
          <Label>{l.label}</Label>
          <Select value={l.value} onValueChange={l.onChange} disabled={l.disabled}>
            <SelectTrigger><SelectValue placeholder={l.disabled ? "Select above first" : `Select ${l.label.toLowerCase()}`} /></SelectTrigger>
            <SelectContent>
              {l.options.map((o) => (
                <SelectItem key={o.id} value={String(o.id)}>{o.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ))}
    </div>
  );
}

export default function Clients() {
  const { user, can } = useAuth();
  const { data: packages } = usePackages();
  const { data: clients, isLoading } = useListClients();
  const createClient = useCreateClient();
  const updateClient = useUpdateClient();
  const deleteClient = useDeleteClient();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dialog, setDialog] = useState<"create" | "edit" | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<CForm>(emptyForm);
  const [editId, setEditId] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  async function getLocation() {
    if (!navigator.geolocation) {
      toast({ title: "Geolocation is not supported by your browser", variant: "destructive" });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setForm((prev) => ({
          ...prev,
          latitude: latitude.toFixed(6),
          longitude: longitude.toFixed(6),
        }));
        toast({ title: "Location detected", description: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}` });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        const messages: Record<number, string> = {
          1: "Location permission denied. Please allow access in your browser settings.",
          2: "Location unavailable. Try again.",
          3: "Location request timed out. Try again.",
        };
        toast({ title: messages[err.code] ?? "Could not get location", variant: "destructive" });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  const canAdd = can("clients", "add");
  const canEdit = can("clients", "edit");
  const canDelete = can("clients", "delete");

  const filtered = (clients ?? []).filter((c) => {
    const q = search.toLowerCase();
    const matchSearch = !search || c.name.toLowerCase().includes(q) || c.connectionId.toLowerCase().includes(q) || c.phone.includes(q) || (c.pppoeId ?? "").toLowerCase().includes(q) || (c.clientCode ?? "").toLowerCase().includes(q);
    const matchStatus = statusFilter === "all" || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  function openCreate() { setForm(emptyForm); setEditId(null); setDialog("create"); }
  function openEdit(c: Client) {
    setForm({
      name: c.name, clientCode: c.clientCode ?? "", pppoeId: c.pppoeId ?? "",
      package: c.package ?? "", monthlyBill: c.monthlyBill != null ? String(c.monthlyBill) : "",
      phone: c.phone, address: c.address, email: c.email ?? "",
      zone: c.zone ?? "", subZone: c.subZone ?? "", tjBox: c.tjBox ?? "",
      districtId: c.districtId != null ? String(c.districtId) : "",
      thanaId: c.thanaId != null ? String(c.thanaId) : "",
      locationZoneId: c.locationZoneId != null ? String(c.locationZoneId) : "",
      locationSubZoneId: c.locationSubZoneId != null ? String(c.locationSubZoneId) : "",
      tjBoxId: c.tjBoxId != null ? String(c.tjBoxId) : "",
      latitude: (c as any).latitude ?? "",
      longitude: (c as any).longitude ?? "",
      connectionId: c.connectionId, status: c.status, isCompany: c.isCompany,
    });
    setEditId(c.id); setDialog("edit");
  }

  function invalidate() { qc.invalidateQueries({ queryKey: getListClientsQueryKey() }); }

  async function handleSave() {
    if (!form.name || !form.phone || !form.address || !form.connectionId) {
      toast({ title: "All required fields must be filled", variant: "destructive" }); return;
    }
    const payload = {
      ...form,
      status: form.status as any,
      monthlyBill: form.monthlyBill !== "" ? Number(form.monthlyBill) : undefined,
      clientCode: form.clientCode || undefined,
      pppoeId: form.pppoeId || undefined,
      package: form.package || undefined,
      email: form.email || undefined,
      // Company clients use the structured location hierarchy; individual
      // clients keep using the free-text zone/subZone/tjBox fields.
      zone: form.isCompany ? undefined : (form.zone || undefined),
      subZone: form.isCompany ? undefined : (form.subZone || undefined),
      tjBox: form.isCompany ? undefined : (form.tjBox || undefined),
      latitude: form.latitude || undefined,
      longitude: form.longitude || undefined,
      districtId: form.isCompany && form.districtId ? Number(form.districtId) : null,
      thanaId: form.isCompany && form.thanaId ? Number(form.thanaId) : null,
      locationZoneId: form.isCompany && form.locationZoneId ? Number(form.locationZoneId) : null,
      locationSubZoneId: form.isCompany && form.locationSubZoneId ? Number(form.locationSubZoneId) : null,
      tjBoxId: form.isCompany && form.tjBoxId ? Number(form.tjBoxId) : null,
    };
    try {
      if (dialog === "create") {
        await createClient.mutateAsync({ data: payload });
        toast({ title: "Client created" });
      } else if (dialog === "edit" && editId) {
        await updateClient.mutateAsync({ id: editId, data: payload });
        toast({ title: "Client updated" });
      }
      invalidate(); setDialog(null);
    } catch (e: any) {
      toast({ title: e?.data?.error || "Error saving client", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await deleteClient.mutateAsync({ id: deleteId });
      toast({ title: "Client deleted" });
      invalidate(); setDeleteId(null);
    } catch { toast({ title: "Error deleting client", variant: "destructive" }); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Users className="h-6 w-6 text-primary" />Clients</h1>
          <p className="text-muted-foreground text-sm">{clients?.length ?? 0} clients registered</p>
        </div>
        {canAdd && (
          <Button onClick={openCreate} data-testid="button-create-client">
            <Plus className="h-4 w-4 mr-2" /> Add Client
          </Button>
        )}
      </div>

      <ClientsSummary clients={clients} loading={isLoading} />

      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search clients..." className="pl-9 w-64" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search-client" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="bg-card border rounded-lg overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground text-xs bg-muted/30">
              <th className="text-left px-4 py-3 font-medium">Client</th>
              <th className="text-left px-4 py-3 font-medium">PPPoE ID</th>
              <th className="text-left px-4 py-3 font-medium">Phone</th>
              <th className="text-left px-4 py-3 font-medium">Zone / Sub-zone</th>
              <th className="text-left px-4 py-3 font-medium">Package</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              <th className="text-right px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i} className="border-b">{Array.from({ length: 7 }).map((_, j) => <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>)}</tr>
              ))
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-30" />No clients found
              </td></tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id} className="border-b last:border-0 hover:bg-muted/20" data-testid={`row-client-${c.id}`}>
                  <td className="px-4 py-3">
                    <Link href={`/clients/${c.id}`}>
                      <span className="hover:text-primary cursor-pointer">
                        <span className="font-medium flex items-center gap-1">
                          {c.isCompany ? <Building2 className="h-3.5 w-3.5 text-muted-foreground" /> : <User className="h-3.5 w-3.5 text-muted-foreground" />}
                          {c.name}
                        </span>
                        {c.clientCode && <span className="text-xs text-muted-foreground font-mono">{c.clientCode}</span>}
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {c.pppoeId
                      ? <span className="font-mono text-xs font-semibold text-primary bg-primary/8 px-1.5 py-0.5 rounded">{c.pppoeId}</span>
                      : <span className="text-muted-foreground text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-sm">{c.phone}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {(() => {
                      const cAny = c as any;
                      const structured = [cAny.district, cAny.thana, cAny.locationZone, cAny.locationSubZone, cAny.tjBoxLocation]
                        .filter(Boolean)
                        .map((l: any) => l.name);
                      const legacy = [c.zone, c.subZone].filter(Boolean);
                      const parts = structured.length > 0 ? structured : legacy;
                      return parts.join(" › ") || "—";
                    })()}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{c.package ?? "—"}</td>
                  <td className="px-4 py-3">
                    <Badge variant={c.status === "active" ? "default" : "secondary"} className="text-xs">{c.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canEdit && <Button size="sm" variant="ghost" onClick={() => openEdit(c)} data-testid={`button-edit-client-${c.id}`}><Pencil className="h-3.5 w-3.5" /></Button>}
                    {canDelete && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleteId(c.id)} data-testid={`button-delete-client-${c.id}`}><Trash2 className="h-3.5 w-3.5" /></Button>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{dialog === "create" ? "Add Client" : "Edit Client"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {/* Row 1: Name + Client Code */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Name <span className="text-destructive">*</span></Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="input-client-name" /></div>
              <div className="space-y-1"><Label>Client Code</Label><Input value={form.clientCode} onChange={(e) => setForm({ ...form, clientCode: e.target.value })} placeholder="e.g. CL-001" /></div>
            </div>
            {/* Row 2: PPPoE ID + Package */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>PPPoE ID</Label><Input value={form.pppoeId} onChange={(e) => setForm({ ...form, pppoeId: e.target.value })} placeholder="e.g. user@isp" /></div>
              <div className="space-y-1">
                <Label>Package</Label>
                {Array.isArray(packages) && packages.length > 0 ? (
                  <Select
                    value={form.package}
                    onValueChange={(val) => {
                      const pkg = (packages as PkgOption[]).find((p) => p.name === val);
                      setForm({ ...form, package: val, monthlyBill: pkg ? String(pkg.price) : form.monthlyBill });
                    }}
                  >
                    <SelectTrigger><SelectValue placeholder="Select package…" /></SelectTrigger>
                    <SelectContent>
                      {(packages as PkgOption[]).map((p) => (
                        <SelectItem key={p.id} value={p.name}>
                          {p.name} — ৳{p.price.toLocaleString()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input value={form.package} onChange={(e) => setForm({ ...form, package: e.target.value })} placeholder="e.g. 10 Mbps" />
                )}
              </div>
            </div>
            {/* Row 3: Monthly Bill + Phone */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Monthly Bill (৳)</Label>
                <Input
                  type="number"
                  value={form.monthlyBill}
                  onChange={(e) => setForm({ ...form, monthlyBill: e.target.value })}
                  placeholder="e.g. 500"
                />
                {Array.isArray(packages) && packages.length > 0 && form.package && (
                  <p className="text-[11px] text-muted-foreground">Auto-filled from package. You can override.</p>
                )}
              </div>
              <div className="space-y-1"><Label>Phone <span className="text-destructive">*</span></Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} data-testid="input-client-phone" /></div>
            </div>
            {/* Row 4: Email */}
            <div className="space-y-1"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="e.g. client@email.com" /></div>
            {/* Row 5: Address */}
            <div className="space-y-1">
              <Label>Address <span className="text-destructive">*</span></Label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                data-testid="input-client-address"
              />
            </div>
            {/* Row 5b: Latitude / Longitude */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label>GPS Coordinates</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={getLocation}
                  disabled={locating}
                  className="h-7 px-2.5 text-xs"
                >
                  {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <MapPin className="h-3.5 w-3.5 mr-1" />}
                  {locating ? "Locating…" : "My Location"}
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  placeholder="Latitude"
                />
                <Input
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                  placeholder="Longitude"
                />
              </div>
            </div>
            {/* Row 6: Zone + Sub-zone (individual clients) OR District>Thana>Zone>Sub-Zone>TJ/Box (company clients) */}
            {form.isCompany ? (
              <LocationCascade form={form} setForm={setForm} />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Zone</Label><Input value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} placeholder="e.g. North" /></div>
                  <div className="space-y-1"><Label>Sub-zone</Label><Input value={form.subZone} onChange={(e) => setForm({ ...form, subZone: e.target.value })} placeholder="e.g. Sector-3" /></div>
                </div>
                <div className="space-y-1"><Label>TJ/Box</Label><Input value={form.tjBox} onChange={(e) => setForm({ ...form, tjBox: e.target.value })} placeholder="e.g. TJ-01" /></div>
              </>
            )}
            {/* Row 7: Connection ID */}
            <div className="space-y-1"><Label>Connection ID <span className="text-destructive">*</span></Label><Input value={form.connectionId} onChange={(e) => setForm({ ...form, connectionId: e.target.value })} placeholder="e.g. CON-001" data-testid="input-client-connection-id" /></div>
            {/* Row 8: Status */}
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger data-testid="select-client-status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={form.isCompany} onCheckedChange={(v) => setForm({ ...form, isCompany: v })} data-testid="switch-client-company" />
              <Label>Company Client</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createClient.isPending || updateClient.isPending} data-testid="button-save-client">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Client?</AlertDialogTitle><AlertDialogDescription>This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
