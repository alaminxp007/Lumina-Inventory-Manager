import { useState } from "react";
import {
  useListEmployees,
  useCreateEmployee,
  useUpdateEmployee,
  useDeleteEmployee,
  useListRoles,
  getListEmployeesQueryKey,
} from "@workspace/api-client-react";
import type { Employee } from "@workspace/api-client-react";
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
import { Plus, Pencil, Trash2, Users, Search, HardDrive } from "lucide-react";

const ROLE_COLORS: Record<string, string> = {
  super_admin: "bg-red-100 text-red-800 border-red-200",
  admin: "bg-purple-100 text-purple-800 border-purple-200",
  employee: "bg-blue-100 text-blue-800 border-blue-200",
  viewer: "bg-gray-100 text-gray-800 border-gray-200",
};

// "roleChoice" carries either "super_admin" (the hardcoded bypass) or a
// custom role id (as a string, since <Select> values must be strings).
type EForm = { name: string; phone: string; email: string; roleChoice: string; status: string; password: string };
const emptyForm: EForm = { name: "", phone: "", email: "", roleChoice: "", status: "active", password: "" };

export default function Employees() {
  const { user, isSuperAdmin, can } = useAuth();
  const { data: employees, isLoading } = useListEmployees();
  const { data: roles } = useListRoles();
  const createEmployee = useCreateEmployee();
  const updateEmployee = useUpdateEmployee();
  const deleteEmployee = useDeleteEmployee();
  const qc = useQueryClient();
  const { toast } = useToast();

  const canAdd = can("team", "add");
  const canEdit = can("team", "edit");
  const canDelete = can("team", "delete");

  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<"create" | "edit" | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<EForm>(emptyForm);
  const [editId, setEditId] = useState<number | null>(null);

  const filtered = (employees ?? []).filter((e) => {
    const q = search.toLowerCase();
    return !search || e.name.toLowerCase().includes(q) || e.email.toLowerCase().includes(q) || e.phone.includes(q);
  });

  function openCreate() { setForm(emptyForm); setEditId(null); setDialog("create"); }
  function openEdit(e: Employee) {
    const roleChoice = e.role === "super_admin" ? "super_admin" : (e.roleId != null ? String(e.roleId) : "");
    setForm({ name: e.name, phone: e.phone, email: e.email, roleChoice, status: e.status, password: "" });
    setEditId(e.id); setDialog("edit");
  }

  function invalidate() { qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() }); }

  async function handleSave() {
    if (!form.name || !form.phone || !form.email || !form.roleChoice) {
      toast({ title: "All fields are required", variant: "destructive" }); return;
    }
    if (dialog === "create" && !form.password) {
      toast({ title: "Password is required for new employees", variant: "destructive" }); return;
    }
    const isSuperAdminChoice = form.roleChoice === "super_admin";
    const basePayload: any = {
      name: form.name,
      phone: form.phone,
      email: form.email,
      role: isSuperAdminChoice ? "super_admin" : "employee",
      roleId: isSuperAdminChoice ? null : Number(form.roleChoice),
      status: form.status as any,
    };
    try {
      if (dialog === "create") {
        await createEmployee.mutateAsync({ data: { ...basePayload, password: form.password || "changeme123" } });
        toast({ title: "Employee created" });
      } else if (dialog === "edit" && editId) {
        const updatePayload: any = { ...basePayload };
        if (form.password) updatePayload.password = form.password;
        await updateEmployee.mutateAsync({ id: editId, data: updatePayload });
        toast({ title: "Employee updated" });
      }
      invalidate(); setDialog(null);
    } catch (e: any) {
      toast({ title: e?.data?.error || "Error saving employee", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await deleteEmployee.mutateAsync({ id: deleteId });
      toast({ title: "Employee deleted" });
      invalidate(); setDeleteId(null);
    } catch { toast({ title: "Error deleting employee", variant: "destructive" }); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><HardDrive className="h-6 w-6 text-primary" />Team</h1>
          <p className="text-muted-foreground text-sm">{employees?.length ?? 0} employees</p>
        </div>
        {canAdd && (
          <Button onClick={openCreate} data-testid="button-create-employee">
            <Plus className="h-4 w-4 mr-2" /> Add Employee
          </Button>
        )}
      </div>

      <div className="relative w-full max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search employees..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search-employee" />
      </div>

      <div className="bg-card border rounded-lg overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground text-xs bg-muted/30">
              <th className="text-left px-4 py-3 font-medium">Name</th>
              <th className="text-left px-4 py-3 font-medium">Email</th>
              <th className="text-left px-4 py-3 font-medium">Phone</th>
              <th className="text-left px-4 py-3 font-medium">Role</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              {(canEdit || canDelete) && <th className="text-right px-4 py-3 font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i} className="border-b">{Array.from({ length: 6 }).map((_, j) => <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>)}</tr>
              ))
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-30" />No employees found
              </td></tr>
            ) : (
              filtered.map((e) => (
                <tr key={e.id} className="border-b last:border-0 hover:bg-muted/20" data-testid={`row-employee-${e.id}`}>
                  <td className="px-4 py-3">
                    <div className="font-medium">{e.name}</div>
                    <div className="text-xs text-muted-foreground">{new Date(e.createdAt).toLocaleDateString()}</div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{e.email}</td>
                  <td className="px-4 py-3 text-muted-foreground">{e.phone}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${ROLE_COLORS[e.role] ?? ""}`}>
                      {e.role === "super_admin" ? "Super Admin" : (e.roleName ?? "No role")}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={e.status === "active" ? "default" : "secondary"} className="text-xs">{e.status}</Badge>
                  </td>
                  {(canEdit || canDelete) && (
                    <td className="px-4 py-3 text-right">
                      {canEdit && (
                        <Button size="sm" variant="ghost" onClick={() => openEdit(e)} data-testid={`button-edit-employee-${e.id}`}><Pencil className="h-3.5 w-3.5" /></Button>
                      )}
                      {canDelete && e.id !== user?.id && (
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleteId(e.id)} data-testid={`button-delete-employee-${e.id}`}><Trash2 className="h-3.5 w-3.5" /></Button>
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
        <DialogContent>
          <DialogHeader><DialogTitle>{dialog === "create" ? "Add Employee" : "Edit Employee"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="input-employee-name" /></div>
            <div className="space-y-1"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} data-testid="input-employee-phone" /></div>
            <div className="space-y-1"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} data-testid="input-employee-email" /></div>
            <div className="space-y-1"><Label>Password {dialog === "edit" && <span className="text-muted-foreground text-xs">(leave blank to keep)</span>}</Label>
              <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={dialog === "edit" ? "Leave blank to keep current" : ""} data-testid="input-employee-password" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Role</Label>
                <Select value={form.roleChoice} onValueChange={(v) => setForm({ ...form, roleChoice: v })}>
                  <SelectTrigger data-testid="select-employee-role"><SelectValue placeholder="Select a role" /></SelectTrigger>
                  <SelectContent>
                    {isSuperAdmin && <SelectItem value="super_admin">Super Admin</SelectItem>}
                    {(roles ?? []).map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger data-testid="select-employee-status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createEmployee.isPending || updateEmployee.isPending} data-testid="button-save-employee">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Employee?</AlertDialogTitle><AlertDialogDescription>This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
