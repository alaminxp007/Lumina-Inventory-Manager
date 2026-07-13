import { useState } from "react";
import {
  useListRoles,
  useCreateRole,
  useUpdateRole,
  useDeleteRole,
  getListRolesQueryKey,
} from "@workspace/api-client-react";
import type { Role, RolePermissions } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Pencil, Trash2, ShieldCheck, Search } from "lucide-react";

// Keep in sync with lib/db/src/schema/roles.ts MODULE_KEYS / PERMISSION_ACTIONS.
const MODULES: { key: string; label: string }[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "inventory", label: "Inventory" },
  { key: "assignments", label: "Assignments" },
  { key: "payments", label: "Payments" },
  { key: "clients", label: "Clients" },
  { key: "agents", label: "Agents / Resellers" },
  { key: "reports", label: "Reports" },
  { key: "vendors", label: "Vendors" },
  { key: "categories", label: "Categories" },
  { key: "team", label: "Team" },
  { key: "roles", label: "Roles" },
  { key: "general", label: "Settings" },
];

const ACTIONS: { key: "view" | "add" | "edit" | "delete" | "print"; label: string }[] = [
  { key: "view", label: "View" },
  { key: "add", label: "Add" },
  { key: "edit", label: "Edit" },
  { key: "delete", label: "Delete" },
  { key: "print", label: "Print" },
];

type RForm = { name: string; description: string; permissions: RolePermissions };
const emptyForm: RForm = { name: "", description: "", permissions: {} };

function countGranted(permissions: RolePermissions): number {
  let n = 0;
  for (const mod of Object.values(permissions ?? {})) {
    for (const v of Object.values(mod ?? {})) if (v) n++;
  }
  return n;
}

export default function RolesPage() {
  const { can } = useAuth();
  const { data: roles, isLoading } = useListRoles();
  const createRole = useCreateRole();
  const updateRole = useUpdateRole();
  const deleteRole = useDeleteRole();
  const qc = useQueryClient();
  const { toast } = useToast();

  const canAdd = can("roles", "add");
  const canEdit = can("roles", "edit");
  const canDelete = can("roles", "delete");

  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<"create" | "edit" | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<RForm>(emptyForm);
  const [editId, setEditId] = useState<number | null>(null);

  const filtered = (roles ?? []).filter((r) => !search || r.name.toLowerCase().includes(search.toLowerCase()));

  function invalidate() { qc.invalidateQueries({ queryKey: getListRolesQueryKey() }); }

  function openCreate() { setForm(emptyForm); setEditId(null); setDialog("create"); }
  function openEdit(r: Role) {
    setForm({ name: r.name, description: r.description ?? "", permissions: JSON.parse(JSON.stringify(r.permissions ?? {})) });
    setEditId(r.id); setDialog("edit");
  }

  function togglePermission(moduleKey: string, action: string, checked: boolean) {
    setForm((prev) => {
      const next: RolePermissions = { ...prev.permissions, [moduleKey]: { ...(prev.permissions as any)[moduleKey] } };
      (next as any)[moduleKey][action] = checked;
      // Turning on any action implies view; turning off view clears the rest.
      if (checked && action !== "view") (next as any)[moduleKey].view = true;
      if (!checked && action === "view") {
        for (const a of ACTIONS) (next as any)[moduleKey][a.key] = false;
      }
      return { ...prev, permissions: next };
    });
  }

  function toggleModuleAll(moduleKey: string, checked: boolean) {
    setForm((prev) => {
      const next: RolePermissions = { ...prev.permissions, [moduleKey]: {} as any };
      for (const a of ACTIONS) (next as any)[moduleKey][a.key] = checked;
      return { ...prev, permissions: next };
    });
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast({ title: "Role name is required", variant: "destructive" }); return;
    }
    try {
      const payload = { name: form.name.trim(), description: form.description.trim() || null, permissions: form.permissions };
      if (dialog === "create") {
        await createRole.mutateAsync({ data: payload });
        toast({ title: "Role created" });
      } else if (dialog === "edit" && editId) {
        await updateRole.mutateAsync({ id: editId, data: payload });
        toast({ title: "Role updated" });
      }
      invalidate(); setDialog(null);
    } catch (e: any) {
      toast({ title: e?.data?.error || "Error saving role", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await deleteRole.mutateAsync({ id: deleteId });
      toast({ title: "Role deleted" });
      invalidate(); setDeleteId(null);
    } catch (e: any) {
      toast({ title: e?.data?.error || "Cannot delete this role", variant: "destructive" });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><ShieldCheck className="h-6 w-6 text-primary" />Roles & Permissions</h1>
          <p className="text-muted-foreground text-sm">
            {roles?.length ?? 0} custom roles &middot; Super Admin always has full access
          </p>
        </div>
        {canAdd && (
          <Button onClick={openCreate} data-testid="button-create-role">
            <Plus className="h-4 w-4 mr-2" /> Add Role
          </Button>
        )}
      </div>

      <div className="relative w-full max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search roles..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search-role" />
      </div>

      <div className="bg-card border rounded-lg overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground text-xs bg-muted/30">
              <th className="text-left px-4 py-3 font-medium">Name</th>
              <th className="text-left px-4 py-3 font-medium">Description</th>
              <th className="text-left px-4 py-3 font-medium">Permissions granted</th>
              {(canEdit || canDelete) && <th className="text-right px-4 py-3 font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i} className="border-b">{Array.from({ length: 4 }).map((_, j) => <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>)}</tr>
              ))
            ) : filtered.length === 0 ? (
              <tr><td colSpan={4} className="text-center py-12 text-muted-foreground">
                <ShieldCheck className="h-8 w-8 mx-auto mb-2 opacity-30" />No roles found
              </td></tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id} className="border-b last:border-0 hover:bg-muted/20" data-testid={`row-role-${r.id}`}>
                  <td className="px-4 py-3 font-medium">{r.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.description || "—"}</td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary" className="text-xs">{countGranted(r.permissions ?? {})} permissions</Badge>
                  </td>
                  {(canEdit || canDelete) && (
                    <td className="px-4 py-3 text-right">
                      {canEdit && (
                        <Button size="sm" variant="ghost" onClick={() => openEdit(r)} data-testid={`button-edit-role-${r.id}`}><Pencil className="h-3.5 w-3.5" /></Button>
                      )}
                      {canDelete && (
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleteId(r.id)} data-testid={`button-delete-role-${r.id}`}><Trash2 className="h-3.5 w-3.5" /></Button>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{dialog === "create" ? "Add Role" : "Edit Role"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Role name</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="input-role-name" />
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} data-testid="input-role-description" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Permissions by menu / page</Label>
              <div className="border rounded-lg overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-muted-foreground text-xs bg-muted/30">
                      <th className="text-left px-3 py-2 font-medium">Menu / Page</th>
                      {ACTIONS.map((a) => (
                        <th key={a.key} className="text-center px-3 py-2 font-medium">{a.label}</th>
                      ))}
                      <th className="text-center px-3 py-2 font-medium">All</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MODULES.map((m) => {
                      const modPerms = (form.permissions as any)[m.key] ?? {};
                      const allChecked = ACTIONS.every((a) => !!modPerms[a.key]);
                      return (
                        <tr key={m.key} className="border-b last:border-0">
                          <td className="px-3 py-2 font-medium">{m.label}</td>
                          {ACTIONS.map((a) => (
                            <td key={a.key} className="text-center px-3 py-2">
                              <Checkbox
                                checked={!!modPerms[a.key]}
                                onCheckedChange={(v) => togglePermission(m.key, a.key, !!v)}
                                data-testid={`checkbox-${m.key}-${a.key}`}
                              />
                            </td>
                          ))}
                          <td className="text-center px-3 py-2">
                            <Checkbox
                              checked={allChecked}
                              onCheckedChange={(v) => toggleModuleAll(m.key, !!v)}
                              data-testid={`checkbox-${m.key}-all`}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">
                Enabling Add, Edit, Delete, or Print automatically grants View for that menu. Unchecking View clears the rest.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createRole.isPending || updateRole.isPending} data-testid="button-save-role">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Role?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. Roles currently assigned to employees cannot be deleted.
            </AlertDialogDescription>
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
