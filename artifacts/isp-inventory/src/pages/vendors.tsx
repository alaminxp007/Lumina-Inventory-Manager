import { useState } from "react";
import {
  useListVendors,
  useCreateVendor,
  useUpdateVendor,
  useDeleteVendor,
  getListVendorsQueryKey,
} from "@workspace/api-client-react";
import type { Vendor, VendorInput } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Pencil, Trash2, Building2, Search } from "lucide-react";

type VendorFormData = Omit<VendorInput, ""> & { name: string; phone: string; email: string; address: string; companyName: string };

const emptyForm: VendorFormData = { name: "", phone: "", email: "", address: "", companyName: "" };

export default function Vendors() {
  const { user, can } = useAuth();
  const { data: vendors, isLoading } = useListVendors();
  const createVendor = useCreateVendor();
  const updateVendor = useUpdateVendor();
  const deleteVendor = useDeleteVendor();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<"create" | "edit" | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<VendorFormData>(emptyForm);
  const [editId, setEditId] = useState<number | null>(null);

  const canAdd = can("vendors", "add");
  const canEdit = can("vendors", "edit");
  const canDelete = can("vendors", "delete");

  const filtered = (vendors ?? []).filter((v) =>
    v.name.toLowerCase().includes(search.toLowerCase()) ||
    v.companyName.toLowerCase().includes(search.toLowerCase()) ||
    v.email.toLowerCase().includes(search.toLowerCase())
  );

  function openCreate() { setForm(emptyForm); setEditId(null); setDialog("create"); }
  function openEdit(v: Vendor) { setForm({ name: v.name, phone: v.phone, email: v.email, address: v.address, companyName: v.companyName }); setEditId(v.id); setDialog("edit"); }

  function invalidate() { qc.invalidateQueries({ queryKey: getListVendorsQueryKey() }); }

  async function handleSave() {
    if (!form.name || !form.phone || !form.email || !form.address || !form.companyName) {
      toast({ title: "All fields are required", variant: "destructive" }); return;
    }
    try {
      if (dialog === "create") {
        await createVendor.mutateAsync({ data: form });
        toast({ title: "Vendor created" });
      } else if (dialog === "edit" && editId) {
        await updateVendor.mutateAsync({ id: editId, data: form });
        toast({ title: "Vendor updated" });
      }
      invalidate(); setDialog(null);
    } catch {
      toast({ title: "Error saving vendor", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await deleteVendor.mutateAsync({ id: deleteId });
      toast({ title: "Vendor deleted" });
      invalidate(); setDeleteId(null);
    } catch {
      toast({ title: "Error deleting vendor", variant: "destructive" });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Building2 className="h-6 w-6 text-primary" />Vendors</h1>
          <p className="text-muted-foreground text-sm">{vendors?.length ?? 0} vendors registered</p>
        </div>
        {canAdd && (
          <Button onClick={openCreate} data-testid="button-create-vendor">
            <Plus className="h-4 w-4 mr-2" /> Add Vendor
          </Button>
        )}
      </div>

      <div className="relative w-full max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search vendors..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search-vendor" />
      </div>

      <div className="bg-card border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground text-xs bg-muted/30">
              <th className="text-left px-4 py-3 font-medium">Name</th>
              <th className="text-left px-4 py-3 font-medium">Company</th>
              <th className="text-left px-4 py-3 font-medium">Phone</th>
              <th className="text-left px-4 py-3 font-medium">Email</th>
              <th className="text-left px-4 py-3 font-medium">Address</th>
              {(canEdit || canDelete) && <th className="text-right px-4 py-3 font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i} className="border-b">
                  {Array.from({ length: (canEdit || canDelete) ? 6 : 5 }).map((_, j) => (
                    <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>
                  ))}
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr><td colSpan={(canEdit || canDelete) ? 6 : 5} className="text-center py-12 text-muted-foreground">
                <Building2 className="h-8 w-8 mx-auto mb-2 opacity-30" />No vendors found
              </td></tr>
            ) : (
              filtered.map((v) => (
                <tr key={v.id} className="border-b last:border-0 hover:bg-muted/20" data-testid={`row-vendor-${v.id}`}>
                  <td className="px-4 py-3 font-medium">{v.name}</td>
                  <td className="px-4 py-3">{v.companyName}</td>
                  <td className="px-4 py-3 text-muted-foreground">{v.phone}</td>
                  <td className="px-4 py-3 text-muted-foreground">{v.email}</td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">{v.address}</td>
                  {(canEdit || canDelete) && (
                    <td className="px-4 py-3 text-right">
                      {canEdit && <Button size="sm" variant="ghost" onClick={() => openEdit(v)} data-testid={`button-edit-vendor-${v.id}`}><Pencil className="h-3.5 w-3.5" /></Button>}
                      {canDelete && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleteId(v.id)} data-testid={`button-delete-vendor-${v.id}`}><Trash2 className="h-3.5 w-3.5" /></Button>}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{dialog === "create" ? "Add Vendor" : "Edit Vendor"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {(["name", "companyName", "phone", "email", "address"] as const).map((field) => (
              <div key={field} className="space-y-1">
                <Label>{field === "companyName" ? "Company Name" : field.charAt(0).toUpperCase() + field.slice(1)}</Label>
                <Input value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} data-testid={`input-vendor-${field}`} />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createVendor.isPending || updateVendor.isPending} data-testid="button-save-vendor">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Vendor?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
