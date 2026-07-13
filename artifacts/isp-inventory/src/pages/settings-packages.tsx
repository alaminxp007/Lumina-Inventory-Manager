import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Pencil, Trash2, Package } from "lucide-react";
function authFetch(url: string, opts: RequestInit = {}) {
  const token = localStorage.getItem("isp_token");
  return fetch(url, { ...opts, headers: { ...(opts.headers ?? {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
}

type Pkg = { id: number; name: string; price: number; description: string | null; isActive: boolean };

const QUERY_KEY = ["packages-all"];

function usePackages() {
  return useQuery<Pkg[]>({
    queryKey: QUERY_KEY,
    queryFn: () => authFetch("/api/packages?all=true").then((r) => r.json()),
  });
}

export default function SettingsPackages() {
  const { can } = useAuth();
  const { data, isLoading } = usePackages();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [dialog, setDialog] = useState<"create" | "edit" | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [editItem, setEditItem] = useState<Pkg | null>(null);
  const [form, setForm] = useState({ name: "", price: "", description: "", isActive: true });

  const canEdit = can("general", "edit");

  function invalidate() {
    qc.invalidateQueries({ queryKey: QUERY_KEY });
    qc.invalidateQueries({ queryKey: ["packages"] });
  }

  const createMut = useMutation({
    mutationFn: (body: object) =>
      authFetch("/api/packages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      }),
    onSuccess: () => { invalidate(); setDialog(null); toast({ title: "Package created" }); },
    onError: () => toast({ title: "Error", description: "Could not create package", variant: "destructive" }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: number; body: object }) =>
      authFetch(`/api/packages/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      }),
    onSuccess: () => { invalidate(); setDialog(null); toast({ title: "Package updated" }); },
    onError: () => toast({ title: "Error", description: "Could not update package", variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) =>
      authFetch(`/api/packages/${id}`, { method: "DELETE" }).then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      }),
    onSuccess: () => { invalidate(); setDeleteId(null); toast({ title: "Package deleted" }); },
    onError: () => toast({ title: "Error", description: "Could not delete package", variant: "destructive" }),
  });

  function openCreate() {
    setForm({ name: "", price: "", description: "", isActive: true });
    setEditItem(null);
    setDialog("create");
  }

  function openEdit(p: Pkg) {
    setForm({ name: p.name, price: String(p.price), description: p.description ?? "", isActive: p.isActive });
    setEditItem(p);
    setDialog("edit");
  }

  function handleSave() {
    if (!form.name.trim() || !form.price) return;
    const body = { name: form.name.trim(), price: Number(form.price), description: form.description.trim() || null, isActive: form.isActive };
    if (dialog === "create") createMut.mutate(body);
    else if (editItem) updateMut.mutate({ id: editItem.id, body });
  }

  const isSaving = createMut.isPending || updateMut.isPending;
  const pkgs = Array.isArray(data) ? data : [];

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2"><Package className="h-5 w-5 text-primary" />Packages</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage internet packages and their monthly prices.</p>
        </div>
        {canEdit && (
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4 mr-1.5" />
            Add Package
          </Button>
        )}
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Package Name</th>
              <th className="text-left px-4 py-3 font-medium">Monthly Price (৳)</th>
              <th className="text-left px-4 py-3 font-medium">Description</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              {canEdit && <th className="px-4 py-3" />}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="px-4 py-3" colSpan={5}><Skeleton className="h-4 w-full" /></td>
                </tr>
              ))
            ) : pkgs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                  <Package className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  No packages yet. Add one to get started.
                </td>
              </tr>
            ) : (
              pkgs.map((p) => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">{p.name}</td>
                  <td className="px-4 py-3 font-mono">৳ {p.price.toLocaleString()}</td>
                  <td className="px-4 py-3 text-muted-foreground">{p.description ?? "—"}</td>
                  <td className="px-4 py-3">
                    {p.isActive
                      ? <Badge variant="outline" className="text-emerald-600 border-emerald-200 bg-emerald-50">Active</Badge>
                      : <Badge variant="outline" className="text-muted-foreground">Inactive</Badge>
                    }
                  </td>
                  {canEdit && (
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => openEdit(p)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleteId(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{dialog === "create" ? "Add Package" : "Edit Package"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label>Package Name <span className="text-destructive">*</span></Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. 10 Mbps, 20 Mbps, Unlimited"
                onKeyDown={(e) => e.key === "Enter" && handleSave()}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Monthly Price (৳) <span className="text-destructive">*</span></Label>
              <Input
                type="number"
                min={0}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="e.g. 500"
                onKeyDown={(e) => e.key === "Enter" && handleSave()}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Optional note (e.g. fiber, shared)"
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="pkg-active"
                checked={form.isActive}
                onCheckedChange={(v) => setForm({ ...form, isActive: v })}
              />
              <Label htmlFor="pkg-active">Active (visible when adding clients)</Label>
            </div>
          </div>
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={isSaving || !form.name.trim() || !form.price}>
              {isSaving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Package?</AlertDialogTitle>
            <AlertDialogDescription>
              This package will be permanently removed. Existing clients with this package will not be affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteMut.mutate(deleteId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
