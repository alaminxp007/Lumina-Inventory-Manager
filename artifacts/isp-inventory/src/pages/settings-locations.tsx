import { useState } from "react";
import {
  useListLocations,
  useCreateLocation,
  useUpdateLocation,
  useDeleteLocation,
  getListLocationsQueryKey,
} from "@workspace/api-client-react";
import type { Location } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Pencil, Trash2, ChevronRight, MapPin } from "lucide-react";

type LevelKey = "district" | "thana" | "zone" | "sub_zone" | "tj_box";

const LEVELS: { key: LevelKey; label: string; addLabel: string; badgeClass: string; rowClass: string }[] = [
  { key: "district", label: "District", addLabel: "Add District", badgeClass: "bg-blue-100 text-blue-700", rowClass: "bg-blue-50/60 hover:bg-blue-50" },
  { key: "thana", label: "Thana", addLabel: "Add Thana", badgeClass: "bg-violet-100 text-violet-700", rowClass: "hover:bg-muted/20" },
  { key: "zone", label: "Zone", addLabel: "Add Zone", badgeClass: "bg-amber-100 text-amber-700", rowClass: "bg-amber-50/60 hover:bg-amber-50" },
  { key: "sub_zone", label: "Sub-Zone", addLabel: "Add Sub-Zone", badgeClass: "bg-emerald-100 text-emerald-700", rowClass: "hover:bg-muted/20" },
  { key: "tj_box", label: "TJ/Box", addLabel: "Add TJ/Box", badgeClass: "bg-rose-100 text-rose-700", rowClass: "hover:bg-muted/20" },
];

export default function SettingsLocations() {
  const { can } = useAuth();
  const { data: allLocations, isLoading } = useListLocations(
    {},
    { query: { queryKey: getListLocationsQueryKey() as any } }
  );
  const createLocation = useCreateLocation();
  const updateLocation = useUpdateLocation();
  const deleteLocation = useDeleteLocation();
  const qc = useQueryClient();
  const { toast } = useToast();

  const canEdit = can("general", "edit");

  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [dialog, setDialog] = useState<{ mode: "create" | "edit"; level: LevelKey; parentId: number | null; editId?: number } | null>(null);
  const [name, setName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Location | null>(null);

  const locations = allLocations ?? [];
  const childrenOf = (parentId: number | null) =>
    locations
      .filter((l) => (parentId === null ? l.parentId == null : l.parentId === parentId))
      .sort((a, b) => a.name.localeCompare(b.name));

  function invalidate() {
    qc.invalidateQueries({ queryKey: getListLocationsQueryKey() });
  }

  function toggleExpand(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function openCreate(level: LevelKey, parentId: number | null) {
    setName("");
    setDialog({ mode: "create", level, parentId });
  }

  function openEdit(loc: Location) {
    setName(loc.name);
    setDialog({ mode: "edit", level: loc.level as LevelKey, parentId: loc.parentId ?? null, editId: loc.id });
  }

  async function handleSave() {
    if (!name.trim() || !dialog) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    try {
      if (dialog.mode === "edit" && dialog.editId) {
        await updateLocation.mutateAsync({ id: dialog.editId, data: { name: name.trim() } });
        toast({ title: "Location updated" });
      } else {
        await createLocation.mutateAsync({
          data: { name: name.trim(), level: dialog.level, parentId: dialog.parentId },
        });
        toast({ title: "Location added" });
        if (dialog.parentId != null) setExpanded((prev) => new Set(prev).add(dialog.parentId!));
      }
      invalidate();
      setDialog(null);
    } catch (e: any) {
      toast({ title: e?.data?.error || "Error saving location", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await deleteLocation.mutateAsync({ id: deleteTarget.id });
      toast({ title: "Location deleted" });
      invalidate();
      setDeleteTarget(null);
    } catch (e: any) {
      toast({ title: e?.data?.error || "Error deleting location", variant: "destructive" });
    }
  }

  function renderNode(loc: Location, depth: number) {
    const levelIdx = LEVELS.findIndex((l) => l.key === loc.level);
    const nextLevel = LEVELS[levelIdx + 1];
    const kids = childrenOf(loc.id);
    const isExpanded = expanded.has(loc.id);

    return (
      <div key={loc.id} className={depth > 0 ? "border-t" : ""}>
        <div
          className={`flex items-center justify-between px-4 py-2.5 ${LEVELS[levelIdx]?.rowClass ?? "hover:bg-muted/20"} ${kids.length > 0 || nextLevel ? "cursor-pointer" : ""}`}
          style={{ paddingLeft: `${16 + depth * 24}px` }}
          onClick={() => (kids.length > 0 || nextLevel) && toggleExpand(loc.id)}
        >
          <div className="flex items-center gap-2">
            {kids.length > 0 || nextLevel ? (
              <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${isExpanded ? "rotate-90" : ""}`} />
            ) : (
              <span className="w-4" />
            )}
            <span className="text-sm font-medium">{loc.name}</span>
            <span className={`text-[11px] uppercase tracking-wide rounded-full px-2 py-0.5 ${LEVELS[levelIdx]?.badgeClass ?? "text-muted-foreground bg-muted"}`}>
              {LEVELS[levelIdx]?.label}
            </span>
            {kids.length > 0 && (
              <span className="text-xs text-muted-foreground">
                {kids.length} {nextLevel ? nextLevel.label.toLowerCase() : "item"}{kids.length === 1 ? "" : "s"}
              </span>
            )}
          </div>
          {canEdit && (
            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              {nextLevel && (
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => openCreate(nextLevel.key, loc.id)}>
                  <Plus className="h-3 w-3 mr-1" /> {nextLevel.label}
                </Button>
              )}
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openEdit(loc)}>
                <Pencil className="h-3 w-3" />
              </Button>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => setDeleteTarget(loc)}>
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>
        {isExpanded && kids.map((k) => renderNode(k, depth + 1))}
      </div>
    );
  }

  const districts = childrenOf(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><MapPin className="h-6 w-6 text-primary" />Locations</h1>
          <p className="text-muted-foreground text-sm">
            Manage the District &gt; Thana &gt; Zone &gt; Sub-Zone &gt; TJ/Box hierarchy used for company clients
          </p>
        </div>
        {canEdit && (
          <Button onClick={() => openCreate("district", null)}>
            <Plus className="h-4 w-4 mr-2" /> Add District
          </Button>
        )}
      </div>

      <div className="bg-card border rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-64" />
          </div>
        ) : districts.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <MapPin className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p>No districts yet. Add one to get started.</p>
          </div>
        ) : (
          districts.map((d) => renderNode(d, 0))
        )}
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {dialog?.mode === "edit" ? "Edit" : "Add"} {LEVELS.find((l) => l.key === dialog?.level)?.label}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-1">
            <Label>Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter name"
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createLocation.isPending || updateLocation.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This location must have no children and no clients assigned to it. This action cannot be undone.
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
