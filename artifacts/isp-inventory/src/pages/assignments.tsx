import { useState } from "react";
import {
  useListAssignments,
  useCreateAssignment,
  useUpdateAssignment,
  useDeleteAssignment,
  useListProducts,
  useListClients,
  useListEmployees,
  getListAssignmentsQueryKey,
  getListProductsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Pencil, Trash2, Link2, Search, RotateCcw } from "lucide-react";

type AForm = { productId: string; clientId: string; employeeId: string; saleType: string; amount: string; installDate: string; notes: string };
const emptyForm: AForm = { productId: "", clientId: "", employeeId: "", saleType: "paid", amount: "", installDate: new Date().toISOString().split("T")[0], notes: "" };

export default function Assignments() {
  const { user } = useAuth();
  const { data: assignments, isLoading } = useListAssignments();
  const { data: products } = useListProducts();
  const { data: clients } = useListClients();
  const { data: employees } = useListEmployees();
  const createAssignment = useCreateAssignment();
  const updateAssignment = useUpdateAssignment();
  const deleteAssignment = useDeleteAssignment();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [saleTypeFilter, setSaleTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dialog, setDialog] = useState<"create" | "edit" | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<AForm>(emptyForm);
  const [editId, setEditId] = useState<number | null>(null);

  const canCreate = user?.role !== "viewer";
  const canDelete = user?.role === "super_admin" || user?.role === "admin";

  const availableProducts = (products ?? []).filter((p) => p.status === "in_stock");

  const filtered = (assignments ?? []).filter((a) => {
    const q = search.toLowerCase();
    const matchSearch = !search ||
      (a.product?.name ?? "").toLowerCase().includes(q) ||
      (a.client?.name ?? "").toLowerCase().includes(q) ||
      (a.employee?.name ?? "").toLowerCase().includes(q);
    const matchSale = saleTypeFilter === "all" || a.saleType === saleTypeFilter;
    const matchStatus = statusFilter === "all" || a.status === statusFilter;
    return matchSearch && matchSale && matchStatus;
  });

  function openCreate() { setForm(emptyForm); setEditId(null); setDialog("create"); }

  function invalidate() {
    qc.invalidateQueries({ queryKey: getListAssignmentsQueryKey() });
    qc.invalidateQueries({ queryKey: getListProductsQueryKey() });
  }

  async function handleSave() {
    if (!form.productId || !form.clientId || !form.employeeId || !form.installDate) {
      toast({ title: "Product, client, employee, and install date are required", variant: "destructive" }); return;
    }
    try {
      if (dialog === "create") {
        await createAssignment.mutateAsync({
          data: {
            productId: Number(form.productId),
            clientId: Number(form.clientId),
            employeeId: Number(form.employeeId),
            saleType: form.saleType as any,
            amount: form.amount ? Number(form.amount) : null,
            installDate: form.installDate,
            notes: form.notes || null,
          }
        });
        toast({ title: "Assignment created" });
      } else if (dialog === "edit" && editId) {
        await updateAssignment.mutateAsync({
          id: editId,
          data: {
            saleType: form.saleType as any,
            amount: form.amount ? Number(form.amount) : null,
            installDate: form.installDate,
            notes: form.notes || null,
          }
        });
        toast({ title: "Assignment updated" });
      }
      invalidate(); setDialog(null);
    } catch (e: any) {
      toast({ title: e?.data?.error || "Error saving assignment", variant: "destructive" });
    }
  }

  async function handleReturn(id: number) {
    try {
      await updateAssignment.mutateAsync({ id, data: { status: "returned" } });
      toast({ title: "Product returned to stock" });
      invalidate();
    } catch { toast({ title: "Error returning product", variant: "destructive" }); }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await deleteAssignment.mutateAsync({ id: deleteId });
      toast({ title: "Assignment deleted" });
      invalidate(); setDeleteId(null);
    } catch { toast({ title: "Error deleting assignment", variant: "destructive" }); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Assignments</h1>
          <p className="text-muted-foreground text-sm">{assignments?.length ?? 0} total assignments</p>
        </div>
        {canCreate && (
          <Button onClick={openCreate} data-testid="button-create-assignment">
            <Plus className="h-4 w-4 mr-2" /> Assign Product
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by product, client, employee..." className="pl-9 w-72" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search-assignment" />
        </div>
        <Select value={saleTypeFilter} onValueChange={setSaleTypeFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Sale Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="free">Free</SelectItem>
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

      <div className="bg-card border rounded-lg overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground text-xs bg-muted/30">
              <th className="text-left px-4 py-3 font-medium">Product</th>
              <th className="text-left px-4 py-3 font-medium">Client</th>
              <th className="text-left px-4 py-3 font-medium">Assigned By</th>
              <th className="text-left px-4 py-3 font-medium">Type</th>
              <th className="text-left px-4 py-3 font-medium">Amount</th>
              <th className="text-left px-4 py-3 font-medium">Install Date</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              <th className="text-right px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b">{Array.from({ length: 8 }).map((_, j) => <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>)}</tr>
              ))
            ) : filtered.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">
                <Link2 className="h-8 w-8 mx-auto mb-2 opacity-30" />No assignments found
              </td></tr>
            ) : (
              filtered.map((a) => (
                <tr key={a.id} className="border-b last:border-0 hover:bg-muted/20" data-testid={`row-assignment-${a.id}`}>
                  <td className="px-4 py-2.5">
                    <div className="font-medium">{a.product?.name ?? "-"}</div>
                    <div className="text-xs text-muted-foreground">{a.product?.subCategory}</div>
                  </td>
                  <td className="px-4 py-2.5">{a.client?.name ?? "-"}</td>
                  <td className="px-4 py-2.5">{a.employee?.name ?? "-"}</td>
                  <td className="px-4 py-2.5">
                    <Badge variant={a.saleType === "paid" ? "default" : "secondary"} className="text-xs">{a.saleType}</Badge>
                  </td>
                  <td className="px-4 py-2.5">{a.amount != null ? `৳${Number(a.amount).toLocaleString()}` : "—"}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{a.installDate}</td>
                  <td className="px-4 py-2.5">
                    <Badge variant={a.status === "active" ? "outline" : "secondary"} className="text-xs">{a.status}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right space-x-1">
                    {canCreate && a.status === "active" && (
                      <Button size="sm" variant="ghost" title="Return product" onClick={() => handleReturn(a.id)} data-testid={`button-return-assignment-${a.id}`}>
                        <RotateCcw className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {canDelete && (
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleteId(a.id)} data-testid={`button-delete-assignment-${a.id}`}><Trash2 className="h-3.5 w-3.5" /></Button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Assign Product to Client</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Product (In Stock only)</Label>
              <Select value={form.productId} onValueChange={(v) => setForm({ ...form, productId: v })}>
                <SelectTrigger data-testid="select-assignment-product"><SelectValue placeholder="Select product" /></SelectTrigger>
                <SelectContent>
                  {availableProducts.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name} — {p.subCategory} {p.serialNumber ? `(${p.serialNumber})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {availableProducts.length === 0 && <p className="text-xs text-muted-foreground">No products in stock available to assign.</p>}
            </div>
            <div className="space-y-1">
              <Label>Client</Label>
              <Select value={form.clientId} onValueChange={(v) => setForm({ ...form, clientId: v })}>
                <SelectTrigger data-testid="select-assignment-client"><SelectValue placeholder="Select client" /></SelectTrigger>
                <SelectContent>
                  {(clients ?? []).filter(c => c.status === "active").map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>{c.name} ({c.connectionId})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Assigned By</Label>
              <Select value={form.employeeId} onValueChange={(v) => setForm({ ...form, employeeId: v })}>
                <SelectTrigger data-testid="select-assignment-employee"><SelectValue placeholder="Select employee" /></SelectTrigger>
                <SelectContent>
                  {(employees ?? []).filter(e => e.status === "active").map((e) => (
                    <SelectItem key={e.id} value={String(e.id)}>{e.name} ({e.role})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Sale Type</Label>
                <Select value={form.saleType} onValueChange={(v) => setForm({ ...form, saleType: v })}>
                  <SelectTrigger data-testid="select-assignment-sale-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="free">Free</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Amount (৳)</Label>
                <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" disabled={form.saleType === "free"} data-testid="input-assignment-amount" />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Install Date</Label>
              <Input type="date" value={form.installDate} onChange={(e) => setForm({ ...form, installDate: e.target.value })} data-testid="input-assignment-install-date" />
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} data-testid="input-assignment-notes" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createAssignment.isPending} data-testid="button-save-assignment">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Assignment?</AlertDialogTitle><AlertDialogDescription>This will remove the assignment record. The product status will not be automatically updated.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
