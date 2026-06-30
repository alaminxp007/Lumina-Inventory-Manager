import { useState } from "react";
import {
  useListProducts,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  useListVendors,
  getListProductsQueryKey,
} from "@workspace/api-client-react";
import type { Product } from "@workspace/api-client-react";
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
import { Plus, Pencil, Trash2, Package, Search } from "lucide-react";

const EQUIPMENT_SUBS = ["ONU", "Router", "Switch", "OLT", "Patch Cord", "Splitter", "Media Converter", "Ethernet Cable"];
const FIBER_SUBS = ["Cable", "Joint Box", "Patch Cord", "Fiber Splice", "Drop Cable", "PLC Splitter"];

const STATUS_COLORS: Record<string, string> = {
  in_stock: "bg-green-100 text-green-800 border-green-200",
  assigned: "bg-blue-100 text-blue-800 border-blue-200",
  sold: "bg-amber-100 text-amber-800 border-amber-200",
  damaged: "bg-red-100 text-red-800 border-red-200",
};

type PForm = {
  name: string; category: "equipment" | "fiber"; subCategory: string;
  vendorId: string; serialNumber: string; macAddress: string;
  purchasePrice: string; salePrice: string; status: string; notes: string;
};

const emptyForm: PForm = { name: "", category: "equipment", subCategory: "ONU", vendorId: "", serialNumber: "", macAddress: "", purchasePrice: "", salePrice: "", status: "in_stock", notes: "" };

export default function Products() {
  const { user } = useAuth();
  const { data: products, isLoading } = useListProducts();
  const { data: vendors } = useListVendors();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dialog, setDialog] = useState<"create" | "edit" | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<PForm>(emptyForm);
  const [editId, setEditId] = useState<number | null>(null);

  const canEdit = user?.role === "super_admin" || user?.role === "admin";

  const filtered = (products ?? []).filter((p) => {
    const q = search.toLowerCase();
    const matchSearch = !search || p.name.toLowerCase().includes(q) ||
      (p.serialNumber ?? "").toLowerCase().includes(q) ||
      (p.macAddress ?? "").toLowerCase().includes(q) ||
      p.subCategory.toLowerCase().includes(q);
    const matchCat = catFilter === "all" || p.category === catFilter;
    const matchStatus = statusFilter === "all" || p.status === statusFilter;
    return matchSearch && matchCat && matchStatus;
  });

  const subOptions = form.category === "equipment" ? EQUIPMENT_SUBS : FIBER_SUBS;

  function openCreate() { setForm(emptyForm); setEditId(null); setDialog("create"); }
  function openEdit(p: Product) {
    setForm({
      name: p.name, category: p.category, subCategory: p.subCategory,
      vendorId: p.vendorId ? String(p.vendorId) : "",
      serialNumber: p.serialNumber ?? "", macAddress: p.macAddress ?? "",
      purchasePrice: String(p.purchasePrice), salePrice: String(p.salePrice),
      status: p.status, notes: p.notes ?? "",
    });
    setEditId(p.id); setDialog("edit");
  }

  function invalidate() { qc.invalidateQueries({ queryKey: getListProductsQueryKey() }); }

  async function handleSave() {
    if (!form.name || !form.category || !form.subCategory) {
      toast({ title: "Name, category, and subcategory are required", variant: "destructive" }); return;
    }
    const payload = {
      name: form.name, category: form.category, subCategory: form.subCategory,
      vendorId: form.vendorId ? Number(form.vendorId) : null,
      serialNumber: form.serialNumber || null, macAddress: form.macAddress || null,
      purchasePrice: Number(form.purchasePrice) || 0, salePrice: Number(form.salePrice) || 0,
      notes: form.notes || null,
      ...(dialog === "edit" ? { status: form.status as any } : {}),
    };
    try {
      if (dialog === "create") {
        await createProduct.mutateAsync({ data: payload });
        toast({ title: "Product created" });
      } else if (dialog === "edit" && editId) {
        await updateProduct.mutateAsync({ id: editId, data: payload });
        toast({ title: "Product updated" });
      }
      invalidate(); setDialog(null);
    } catch (e: any) {
      toast({ title: e?.data?.error || "Error saving product", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await deleteProduct.mutateAsync({ id: deleteId });
      toast({ title: "Product deleted" });
      invalidate(); setDeleteId(null);
    } catch { toast({ title: "Error deleting product", variant: "destructive" }); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Products</h1>
          <p className="text-muted-foreground text-sm">{products?.length ?? 0} products in inventory</p>
        </div>
        {canEdit && (
          <Button onClick={openCreate} data-testid="button-create-product">
            <Plus className="h-4 w-4 mr-2" /> Add Product
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name, serial, MAC..." className="pl-9 w-64" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search-product" />
        </div>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-36" data-testid="select-category-filter"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            <SelectItem value="equipment">Equipment</SelectItem>
            <SelectItem value="fiber">Fiber</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36" data-testid="select-status-filter"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="in_stock">In Stock</SelectItem>
            <SelectItem value="assigned">Assigned</SelectItem>
            <SelectItem value="sold">Sold</SelectItem>
            <SelectItem value="damaged">Damaged</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="bg-card border rounded-lg overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground text-xs bg-muted/30">
              <th className="text-left px-4 py-3 font-medium">Product</th>
              <th className="text-left px-4 py-3 font-medium">Category</th>
              <th className="text-left px-4 py-3 font-medium">Serial / MAC</th>
              <th className="text-left px-4 py-3 font-medium">Vendor</th>
              <th className="text-left px-4 py-3 font-medium">Price</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              {canEdit && <th className="text-right px-4 py-3 font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b">{Array.from({ length: 7 }).map((_, j) => <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>)}</tr>
              ))
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">
                <Package className="h-8 w-8 mx-auto mb-2 opacity-30" />No products found
              </td></tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-muted/20" data-testid={`row-product-${p.id}`}>
                  <td className="px-4 py-3">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{p.subCategory}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="capitalize text-xs">{p.category}</Badge>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    <div>{p.serialNumber ?? <span className="text-muted-foreground">—</span>}</div>
                    <div className="text-muted-foreground">{p.macAddress ?? ""}</div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{p.vendor?.name ?? "—"}</td>
                  <td className="px-4 py-3">
                    <div className="text-xs">Buy: ৳{Number(p.purchasePrice).toLocaleString()}</div>
                    <div className="text-xs">Sell: ৳{Number(p.salePrice).toLocaleString()}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[p.status]}`}>
                      {p.status.replace("_", " ")}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(p)} data-testid={`button-edit-product-${p.id}`}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleteId(p.id)} data-testid={`button-delete-product-${p.id}`}><Trash2 className="h-3.5 w-3.5" /></Button>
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
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{dialog === "create" ? "Add Product" : "Edit Product"}</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            <div className="space-y-1">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="input-product-name" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v: any) => setForm({ ...form, category: v, subCategory: v === "equipment" ? "ONU" : "Cable" })}>
                  <SelectTrigger data-testid="select-product-category"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="equipment">Equipment</SelectItem>
                    <SelectItem value="fiber">Fiber</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Sub Category</Label>
                <Select value={form.subCategory} onValueChange={(v) => setForm({ ...form, subCategory: v })}>
                  <SelectTrigger data-testid="select-product-subcategory"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {subOptions.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Vendor</Label>
              <Select value={form.vendorId} onValueChange={(v) => setForm({ ...form, vendorId: v })}>
                <SelectTrigger data-testid="select-product-vendor"><SelectValue placeholder="Select vendor (optional)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None</SelectItem>
                  {(vendors ?? []).map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Serial Number</Label>
                <Input value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} placeholder="Optional" data-testid="input-product-serial" />
              </div>
              <div className="space-y-1">
                <Label>MAC Address</Label>
                <Input value={form.macAddress} onChange={(e) => setForm({ ...form, macAddress: e.target.value })} placeholder="Optional" data-testid="input-product-mac" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Purchase Price (৳)</Label>
                <Input type="number" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} data-testid="input-product-purchase-price" />
              </div>
              <div className="space-y-1">
                <Label>Sale Price (৳)</Label>
                <Input type="number" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} data-testid="input-product-sale-price" />
              </div>
            </div>
            {dialog === "edit" && (
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger data-testid="select-product-status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="in_stock">In Stock</SelectItem>
                    <SelectItem value="assigned">Assigned</SelectItem>
                    <SelectItem value="sold">Sold</SelectItem>
                    <SelectItem value="damaged">Damaged</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} data-testid="input-product-notes" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createProduct.isPending || updateProduct.isPending} data-testid="button-save-product">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove the product from inventory.</AlertDialogDescription>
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
