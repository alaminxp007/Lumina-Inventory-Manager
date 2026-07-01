import { useState, useEffect, useCallback } from "react";
import {
  useListProducts,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  useListVendors,
  useListCategories,
  useBulkCreateProducts,
  getListProductsQueryKey,
  getListCategoriesQueryKey,
} from "@workspace/api-client-react";
import type { Product, ProductCategory } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Pencil, Trash2, Package, Search, Hash } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  in_stock: "bg-green-100 text-green-800 border-green-200",
  assigned: "bg-blue-100 text-blue-800 border-blue-200",
  sold: "bg-amber-100 text-amber-800 border-amber-200",
  damaged: "bg-red-100 text-red-800 border-red-200",
};

type SerialRow = { serial: string; mac: string };

type PForm = {
  name: string;
  productType: "equipment" | "fiber";
  categoryId: string;
  subCategoryId: string;
  condition: "new" | "used";
  vendorId: string;
  hasSerialMac: boolean;
  quantity: number;
  serialRows: SerialRow[];
  purchasePrice: string;
  salePrice: string;
  status: string;
  notes: string;
};

function makeRows(n: number): SerialRow[] {
  return Array.from({ length: n }, () => ({ serial: "", mac: "" }));
}

const emptyForm: PForm = {
  name: "", productType: "equipment", categoryId: "", subCategoryId: "",
  condition: "new", vendorId: "", hasSerialMac: false, quantity: 1,
  serialRows: [{ serial: "", mac: "" }],
  purchasePrice: "", salePrice: "", status: "in_stock", notes: "",
};

export default function Products() {
  const { user } = useAuth();
  const { data: products, isLoading } = useListProducts();
  const { data: vendors } = useListVendors();
  const { data: allCats } = useListCategories({}, { query: { queryKey: getListCategoriesQueryKey() as any } });
  const createProduct = useCreateProduct();
  const bulkCreate = useBulkCreateProducts();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [catFilter, setCatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [conditionFilter, setConditionFilter] = useState("all");
  const [dialog, setDialog] = useState<"create" | "edit" | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<PForm>(emptyForm);
  const [editId, setEditId] = useState<number | null>(null);

  const canEdit = user?.role === "super_admin" || user?.role === "admin";

  const cats = allCats ?? [];
  const topLevel = cats.filter((c) => c.parentId == null);
  const filteredTopLevel = topLevel.filter((c) => c.productType === form.productType);
  const subMap: Record<number, ProductCategory[]> = {};
  cats.filter((c) => c.parentId != null).forEach((c) => {
    if (!subMap[c.parentId!]) subMap[c.parentId!] = [];
    subMap[c.parentId!].push(c);
  });
  const subOptions = form.categoryId ? (subMap[Number(form.categoryId)] ?? []) : [];
  const topLevelForFilter = topLevel.filter((c) => typeFilter === "all" || c.productType === typeFilter);

  // Reset cascades
  useEffect(() => {
    setForm((f) => ({ ...f, categoryId: "", subCategoryId: "" }));
  }, [form.productType]);
  useEffect(() => {
    setForm((f) => ({ ...f, subCategoryId: "" }));
  }, [form.categoryId]);

  // Resize serialRows when quantity changes
  const handleQuantityChange = useCallback((n: number) => {
    const qty = Math.max(1, Math.min(100, n));
    setForm((f) => {
      const rows = [...f.serialRows];
      while (rows.length < qty) rows.push({ serial: "", mac: "" });
      return { ...f, quantity: qty, serialRows: rows.slice(0, qty) };
    });
  }, []);

  // Toggle serial/mac
  const handleSerialToggle = (checked: boolean) => {
    setForm((f) => ({ ...f, hasSerialMac: checked, serialRows: checked ? makeRows(f.quantity) : makeRows(f.quantity) }));
  };

  function getCatName(id: number | null | undefined) {
    if (!id) return null;
    return cats.find((c) => c.id === id)?.name ?? null;
  }

  const filtered = (products ?? []).filter((p) => {
    const q = search.toLowerCase();
    const matchSearch = !search ||
      p.name.toLowerCase().includes(q) ||
      (p.serialNumber ?? "").toLowerCase().includes(q) ||
      (p.macAddress ?? "").toLowerCase().includes(q) ||
      p.subCategory.toLowerCase().includes(q);
    const matchType = typeFilter === "all" || p.category === typeFilter;
    const matchCat = catFilter === "all" || String(p.categoryId) === catFilter;
    const matchStatus = statusFilter === "all" || p.status === statusFilter;
    const matchCond = conditionFilter === "all" || p.condition === conditionFilter;
    return matchSearch && matchType && matchCat && matchStatus && matchCond;
  });

  function openCreate() {
    setForm(emptyForm); setEditId(null); setDialog("create");
  }

  function openEdit(p: Product) {
    setForm({
      name: p.name,
      productType: p.category as "equipment" | "fiber",
      categoryId: p.categoryId ? String(p.categoryId) : "",
      subCategoryId: p.subCategoryId ? String(p.subCategoryId) : "",
      condition: (p.condition as "new" | "used") ?? "new",
      vendorId: p.vendorId ? String(p.vendorId) : "",
      hasSerialMac: !!(p.serialNumber || p.macAddress),
      quantity: 1,
      serialRows: [{ serial: p.serialNumber ?? "", mac: p.macAddress ?? "" }],
      purchasePrice: String(p.purchasePrice),
      salePrice: String(p.salePrice),
      status: p.status,
      notes: p.notes ?? "",
    });
    setEditId(p.id); setDialog("edit");
  }

  function invalidate() { qc.invalidateQueries({ queryKey: getListProductsQueryKey() }); }

  async function handleSave() {
    if (!form.name || !form.productType) {
      toast({ title: "Product name and type are required", variant: "destructive" }); return;
    }

    const selectedCat = cats.find((c) => String(c.id) === form.categoryId);
    const selectedSub = cats.find((c) => String(c.id) === form.subCategoryId);
    const subCategoryText = selectedSub?.name ?? selectedCat?.name ?? form.productType;

    const basePayload = {
      name: form.name,
      category: form.productType,
      subCategory: subCategoryText,
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      subCategoryId: form.subCategoryId ? Number(form.subCategoryId) : null,
      condition: form.condition,
      vendorId: form.vendorId ? Number(form.vendorId) : null,
      purchasePrice: Number(form.purchasePrice) || 0,
      salePrice: Number(form.salePrice) || 0,
      notes: form.notes || null,
    };

    try {
      if (dialog === "edit" && editId) {
        const row = form.serialRows[0];
        await updateProduct.mutateAsync({
          id: editId,
          data: {
            ...basePayload,
            serialNumber: form.hasSerialMac ? (row.serial || null) : null,
            macAddress: form.hasSerialMac ? (row.mac || null) : null,
            status: form.status as any,
          },
        });
        toast({ title: "Product updated" });
        invalidate(); setDialog(null);
        return;
      }

      // Create — single or bulk
      if (form.quantity === 1 || !form.hasSerialMac) {
        const row = form.serialRows[0];
        await createProduct.mutateAsync({
          data: {
            ...basePayload,
            serialNumber: form.hasSerialMac ? (row.serial || null) : null,
            macAddress: form.hasSerialMac ? (row.mac || null) : null,
          },
        });
        toast({ title: "Product added" });
      } else {
        // Bulk create
        const items = form.serialRows.map((row) => ({
          ...basePayload,
          serialNumber: row.serial || null,
          macAddress: row.mac || null,
        }));
        await bulkCreate.mutateAsync({ data: { items } });
        toast({ title: `${form.quantity} products added` });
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

  const isSaving = createProduct.isPending || updateProduct.isPending || bulkCreate.isPending;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Products</h1>
          <p className="text-muted-foreground text-sm">{products?.length ?? 0} products in inventory</p>
        </div>
        {canEdit && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4 mr-2" /> Add Product
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name, serial, MAC..." className="pl-9 w-64" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setCatFilter("all"); }}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="equipment">Equipment</SelectItem>
            <SelectItem value="fiber">Fiber</SelectItem>
          </SelectContent>
        </Select>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {topLevelForFilter.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={conditionFilter} onValueChange={setConditionFilter}>
          <SelectTrigger className="w-32"><SelectValue placeholder="Condition" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="new">New</SelectItem>
            <SelectItem value="used">Used</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="in_stock">In Stock</SelectItem>
            <SelectItem value="assigned">Assigned</SelectItem>
            <SelectItem value="sold">Sold</SelectItem>
            <SelectItem value="damaged">Damaged</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="bg-card border rounded-lg overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground text-xs bg-muted/30">
              <th className="text-left px-4 py-3 font-medium">Product</th>
              <th className="text-left px-4 py-3 font-medium">Type / Category</th>
              <th className="text-left px-4 py-3 font-medium">Condition</th>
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
                <tr key={i} className="border-b">
                  {Array.from({ length: 8 }).map((_, j) => (
                    <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>
                  ))}
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">
                <Package className="h-8 w-8 mx-auto mb-2 opacity-30" />No products found
              </td></tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-muted/20">
                  <td className="px-4 py-3">
                    <div className="font-medium">{p.name}</div>
                    {p.notes && <div className="text-xs text-muted-foreground truncate max-w-[140px]">{p.notes}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <Badge variant="outline" className="capitalize text-xs">{p.category}</Badge>
                      {getCatName(p.categoryId) && (
                        <Badge variant="secondary" className="text-xs">{getCatName(p.categoryId)}</Badge>
                      )}
                      {getCatName(p.subCategoryId) && (
                        <Badge className="text-xs bg-primary/10 text-primary border border-primary/20 hover:bg-primary/10">
                          {getCatName(p.subCategoryId)}
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                      p.condition === "used"
                        ? "bg-orange-50 text-orange-700 border-orange-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}>
                      {p.condition === "used" ? "Used" : "New"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {p.serialNumber ? <div>{p.serialNumber}</div> : <span className="text-muted-foreground">—</span>}
                    {p.macAddress && <div className="text-muted-foreground">{p.macAddress}</div>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">{p.vendor?.name ?? "—"}</td>
                  <td className="px-4 py-3">
                    <div className="text-xs">Buy: ৳{Number(p.purchasePrice).toLocaleString()}</div>
                    <div className="text-xs text-muted-foreground">Sell: ৳{Number(p.salePrice).toLocaleString()}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[p.status]}`}>
                      {p.status.replace("_", " ")}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(p)}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleteId(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ── Create / Edit Dialog ── */}
      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{dialog === "create" ? "Add Product" : "Edit Product"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">

            {/* Name */}
            <div className="space-y-1">
              <Label>Product Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. ZTE F660 GPON ONU"
              />
            </div>

            {/* Condition */}
            <div className="space-y-1">
              <Label>Condition</Label>
              <div className="flex gap-2">
                {(["new", "used"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm({ ...form, condition: c })}
                    className={`flex-1 py-2 rounded-md text-sm font-medium border transition-colors ${
                      form.condition === c
                        ? c === "new"
                          ? "bg-emerald-50 border-emerald-400 text-emerald-700"
                          : "bg-orange-50 border-orange-400 text-orange-700"
                        : "border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {c === "new" ? "✓ New" : "↩ Used"}
                  </button>
                ))}
              </div>
            </div>

            {/* Type + Category + Sub-category */}
            <div className="space-y-1">
              <Label>Product Type</Label>
              <Select value={form.productType} onValueChange={(v: any) => setForm((f) => ({ ...f, productType: v, categoryId: "", subCategoryId: "" }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="equipment">Equipment</SelectItem>
                  <SelectItem value="fiber">Fiber</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Category</Label>
                <Select
                  value={form.categoryId}
                  onValueChange={(v) => setForm((f) => ({ ...f, categoryId: v, subCategoryId: "" }))}
                  disabled={filteredTopLevel.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={filteredTopLevel.length === 0 ? "No categories" : "Select..."} />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredTopLevel.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Sub-category</Label>
                <Select
                  value={form.subCategoryId}
                  onValueChange={(v) => setForm((f) => ({ ...f, subCategoryId: v }))}
                  disabled={subOptions.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={!form.categoryId ? "Pick category first" : subOptions.length === 0 ? "None" : "Select..."} />
                  </SelectTrigger>
                  <SelectContent>
                    {subOptions.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Vendor */}
            <div className="space-y-1">
              <Label>Vendor <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Select value={form.vendorId} onValueChange={(v) => setForm({ ...form, vendorId: v })}>
                <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None</SelectItem>
                  {(vendors ?? []).map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Quantity — only for create */}
            {dialog === "create" && (
              <div className="space-y-1">
                <Label className="flex items-center gap-1">
                  <Hash className="h-3.5 w-3.5" /> Quantity
                </Label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={form.quantity}
                  onChange={(e) => handleQuantityChange(Number(e.target.value))}
                  className="w-28"
                />
              </div>
            )}

            {/* Serial / MAC toggle */}
            <div className="flex items-center gap-2 py-1">
              <Checkbox
                id="has-serial"
                checked={form.hasSerialMac}
                onCheckedChange={(v) => handleSerialToggle(!!v)}
              />
              <label htmlFor="has-serial" className="text-sm font-medium cursor-pointer select-none">
                This product has Serial Number / MAC Address
              </label>
            </div>

            {/* Serial / MAC rows */}
            {form.hasSerialMac && (
              <div className="space-y-2">
                {form.serialRows.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-2 gap-2 items-center">
                    {form.quantity > 1 && (
                      <div className="col-span-2 text-xs text-muted-foreground font-medium">
                        Item {idx + 1}
                      </div>
                    )}
                    <div className="space-y-1">
                      <Label className="text-xs">Serial Number</Label>
                      <Input
                        value={row.serial}
                        onChange={(e) => {
                          const rows = [...form.serialRows];
                          rows[idx] = { ...rows[idx], serial: e.target.value };
                          setForm({ ...form, serialRows: rows });
                        }}
                        placeholder="S/N..."
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">MAC Address</Label>
                      <Input
                        value={row.mac}
                        onChange={(e) => {
                          const rows = [...form.serialRows];
                          rows[idx] = { ...rows[idx], mac: e.target.value };
                          setForm({ ...form, serialRows: rows });
                        }}
                        placeholder="XX:XX:XX:XX:XX:XX"
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Prices */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Purchase Price (৳)</Label>
                <Input type="number" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Sale Price (৳)</Label>
                <Input type="number" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} />
              </div>
            </div>

            {/* Status — edit only */}
            {dialog === "edit" && (
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="in_stock">In Stock</SelectItem>
                    <SelectItem value="assigned">Assigned</SelectItem>
                    <SelectItem value="sold">Sold</SelectItem>
                    <SelectItem value="damaged">Damaged</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Notes */}
            <div className="space-y-1">
              <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving
                ? "Saving..."
                : dialog === "create"
                  ? form.quantity > 1
                    ? `Add ${form.quantity} Products`
                    : "Add Product"
                  : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove the product from inventory.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
