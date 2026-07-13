import { useState } from "react";
import {
  useListCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
  getListCategoriesQueryKey,
} from "@workspace/api-client-react";
import type { ProductCategory } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Pencil, Trash2, ChevronRight, Layers, ShieldCheck } from "lucide-react";

type CForm = { name: string; productType: "equipment" | "fiber"; parentId: string; warrantyMonths: string };
const emptyForm: CForm = { name: "", productType: "equipment", parentId: "", warrantyMonths: "0" };

export default function Categories() {
  const { user, can } = useAuth();
  const { data: allCats, isLoading } = useListCategories({}, { query: { queryKey: getListCategoriesQueryKey() as any } });
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [typeFilter, setTypeFilter] = useState<"all" | "equipment" | "fiber">("all");
  const [dialog, setDialog] = useState<"create-cat" | "create-sub" | "edit" | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleteIsParent, setDeleteIsParent] = useState(false);
  const [form, setForm] = useState<CForm>(emptyForm);
  const [editId, setEditId] = useState<number | null>(null);
  const [expandedCats, setExpandedCats] = useState<Set<number>>(new Set());

  const canAdd = can("categories", "add");
  const canEdit = can("categories", "edit");
  const canDelete = can("categories", "delete");

  const cats = allCats ?? [];
  const topLevel = cats.filter((c) => c.parentId === null || c.parentId === undefined);
  const subMap: Record<number, ProductCategory[]> = {};
  cats.filter((c) => c.parentId != null).forEach((c) => {
    if (!subMap[c.parentId!]) subMap[c.parentId!] = [];
    subMap[c.parentId!].push(c);
  });

  const filtered = topLevel.filter((c) => typeFilter === "all" || c.productType === typeFilter);

  function invalidate() {
    qc.invalidateQueries({ queryKey: getListCategoriesQueryKey() });
  }

  function openCreateCat() {
    setForm({ ...emptyForm, productType: typeFilter === "all" ? "equipment" : typeFilter });
    setEditId(null);
    setDialog("create-cat");
  }

  function openCreateSub(parent: ProductCategory) {
    setForm({ name: "", productType: parent.productType as any, parentId: String(parent.id), warrantyMonths: String((parent as any).warrantyMonths ?? 0) });
    setEditId(null);
    setDialog("create-sub");
  }

  function openEdit(cat: ProductCategory) {
    setForm({
      name: cat.name,
      productType: cat.productType as any,
      parentId: cat.parentId ? String(cat.parentId) : "",
      warrantyMonths: String((cat as any).warrantyMonths ?? 0),
    });
    setEditId(cat.id);
    setDialog("edit");
  }

  function confirmDelete(cat: ProductCategory, isParent: boolean) {
    setDeleteId(cat.id);
    setDeleteIsParent(isParent);
  }

  function toggleExpand(id: number) {
    setExpandedCats((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast({ title: "Name is required", variant: "destructive" }); return;
    }
    const warrantyMonths = Math.max(0, Number(form.warrantyMonths) || 0);
    const payload = {
      name: form.name.trim(),
      productType: form.productType,
      parentId: form.parentId ? Number(form.parentId) : null,
      warrantyMonths,
    };
    try {
      if (dialog === "edit" && editId) {
        await updateCategory.mutateAsync({ id: editId, data: { name: payload.name, productType: payload.productType, warrantyMonths } });
        toast({ title: "Category updated" });
      } else {
        await createCategory.mutateAsync({ data: payload });
        toast({ title: payload.parentId ? "Sub-category added" : "Category added" });
      }
      invalidate();
      setDialog(null);
    } catch (e: any) {
      toast({ title: e?.data?.error || "Error saving", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await deleteCategory.mutateAsync({ id: deleteId });
      toast({ title: deleteIsParent ? "Category and its sub-categories deleted" : "Sub-category deleted" });
      invalidate();
      setDeleteId(null);
    } catch {
      toast({ title: "Error deleting", variant: "destructive" });
    }
  }

  const isSubmitting = createCategory.isPending || updateCategory.isPending;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Layers className="h-6 w-6 text-primary" />Product Categories</h1>
          <p className="text-muted-foreground text-sm">
            Manage categories and sub-categories for equipment and fiber products
          </p>
        </div>
        {canAdd && (
          <Button onClick={openCreateCat}>
            <Plus className="h-4 w-4 mr-2" /> Add Category
          </Button>
        )}
      </div>

      <div className="flex gap-2">
        {(["all", "equipment", "fiber"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTypeFilter(t)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              typeFilter === t
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border text-muted-foreground hover:bg-muted"
            }`}
          >
            {t === "all" ? "All Types" : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-card border rounded-lg p-4">
                <Skeleton className="h-5 w-40 mb-2" />
                <Skeleton className="h-4 w-64" />
              </div>
            ))
          : filtered.length === 0
          ? (
            <div className="text-center py-16 text-muted-foreground border rounded-lg bg-card">
              <Layers className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p>No categories yet. Add one to get started.</p>
            </div>
          )
          : filtered.map((cat) => {
              const subs = subMap[cat.id] ?? [];
              const isExpanded = expandedCats.has(cat.id) || subs.length > 0;
              const catWarranty = (cat as any).warrantyMonths ?? 0;

              return (
                <div key={cat.id} className="bg-card border rounded-lg overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 hover:bg-muted/20">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => toggleExpand(cat.id)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <ChevronRight
                          className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-90" : ""}`}
                        />
                      </button>
                      <div>
                        <div className="font-semibold text-sm">{cat.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {subs.length} sub-{subs.length === 1 ? "category" : "categories"}
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={`text-xs capitalize ${
                          cat.productType === "equipment"
                            ? "border-blue-200 text-blue-700 bg-blue-50"
                            : "border-orange-200 text-orange-700 bg-orange-50"
                        }`}
                      >
                        {cat.productType}
                      </Badge>
                      {catWarranty > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                          <ShieldCheck className="h-3 w-3" />
                          {catWarranty}m warranty
                        </span>
                      )}
                    </div>
                    {(canAdd || canEdit || canDelete) && (
                      <div className="flex items-center gap-1">
                        {canAdd && (
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => openCreateSub(cat)}>
                            <Plus className="h-3 w-3 mr-1" /> Sub-category
                          </Button>
                        )}
                        {canEdit && (
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openEdit(cat)}>
                            <Pencil className="h-3 w-3" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => confirmDelete(cat, true)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {isExpanded && subs.length > 0 && (
                    <div className="border-t bg-muted/10">
                      {subs.map((sub, idx) => {
                        const subWarranty = (sub as any).warrantyMonths ?? 0;
                        return (
                          <div
                            key={sub.id}
                            className={`flex items-center justify-between px-4 py-2.5 ${idx < subs.length - 1 ? "border-b" : ""} hover:bg-muted/20`}
                          >
                            <div className="flex items-center gap-3 pl-7">
                              <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/40" />
                              <span className="text-sm">{sub.name}</span>
                              {subWarranty > 0 && (
                                <span className="inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                                  <ShieldCheck className="h-3 w-3" />
                                  {subWarranty}m
                                </span>
                              )}
                            </div>
                            {(canEdit || canDelete) && (
                              <div className="flex items-center gap-1">
                                {canEdit && (
                                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openEdit(sub)}>
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                )}
                                {canDelete && (
                                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => confirmDelete(sub, false)}>
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {dialog === "edit"
                ? "Edit Category"
                : dialog === "create-sub"
                ? "Add Sub-category"
                : "Add Category"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {dialog !== "create-sub" && (
              <div className="space-y-1">
                <Label>Product Type</Label>
                <Select
                  value={form.productType}
                  onValueChange={(v: any) => setForm({ ...form, productType: v })}
                  disabled={dialog === "edit" && !!form.parentId}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="equipment">Equipment</SelectItem>
                    <SelectItem value="fiber">Fiber</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            {dialog === "create-sub" && (
              <div className="space-y-1">
                <Label>Parent Category</Label>
                <Select value={form.parentId} onValueChange={(v) => setForm({ ...form, parentId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select parent" /></SelectTrigger>
                  <SelectContent>
                    {topLevel.filter((c) => c.productType === form.productType).map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={dialog === "create-sub" ? "e.g. EPON, GPON, XPON" : "e.g. ONU, Router, Switch"}
                onKeyDown={(e) => e.key === "Enter" && handleSave()}
              />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Warranty (months)
              </Label>
              <Input
                type="number"
                min={0}
                max={120}
                value={form.warrantyMonths}
                onChange={(e) => setForm({ ...form, warrantyMonths: e.target.value })}
                placeholder="0 = no warranty"
              />
              <p className="text-[11px] text-muted-foreground">
                0 = no warranty. Products sold in this category will auto-get this warranty.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={isSubmitting}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteIsParent ? "Category" : "Sub-category"}?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteIsParent
                ? "This will also delete all sub-categories under it. This action cannot be undone."
                : "This sub-category will be permanently removed."}
            </AlertDialogDescription>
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
