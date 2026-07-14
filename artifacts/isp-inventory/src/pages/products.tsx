import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import {
  useListPurchases,
  useCreatePurchase,
  useDeletePurchase,
  useListProducts,
  useListVendors,
  useListCategories,
  getListPurchasesQueryKey,
  getListProductsQueryKey,
  getListCategoriesQueryKey,
} from "@workspace/api-client-react";
import type { PurchaseEntry } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RoleBadge } from "@/components/role-badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import {
  ChevronDown, ChevronRight, Plus, Trash2,
  FileText, CalendarDays, Building2, Search, Hash, X, Layers,
  User, AlertTriangle, TrendingUp, ShoppingCart, DollarSign,
  BarChart2, Pencil, Check, Loader2, Printer, Wand2,
  ArrowUpDown, ArrowUp, ArrowDown, Box,
} from "lucide-react";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  in_stock: "bg-green-100 text-green-800 border-green-200",
  assigned: "bg-blue-100 text-blue-800 border-blue-200",
  sold: "bg-amber-100 text-amber-800 border-amber-200",
  damaged: "bg-red-100 text-red-800 border-red-200",
  retired: "bg-gray-100 text-gray-600 border-gray-200",
};

// Key the Returns page writes to before navigating here to kick off a
// return→purchase-entry intake (see pages/returns.tsx).
const RETURN_INTAKE_KEY = "isp_pending_return_intake";

type ReturnIntake = {
  assignmentId: number;
  clientName: string;
  clientPhone: string;
  saleType: "paid" | "free";
  product: {
    name: string; brand: string | null; model: string | null;
    category: "equipment" | "fiber"; categoryId: number | null; subCategoryId: number | null;
    serialNumber: string | null; macAddress: string | null;
  };
};

function authFetchJson(url: string, init?: RequestInit) {
  const token = localStorage.getItem("isp_token");
  return fetch(url, {
    ...init,
    headers: { ...(init?.headers ?? {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": "application/json" },
  }).then(async (r) => {
    if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error ?? "Request failed");
    if (r.status === 204) return null;
    return r.json();
  });
}

function fmtDate(d: string) {
  try { return new Date(d).toLocaleDateString("en-BD", { day: "2-digit", month: "short", year: "numeric" }); }
  catch { return d; }
}
function fmtCurrency(n: number) { return "৳" + n.toLocaleString(); }

// ─── Form Types ───────────────────────────────────────────────────────────────

type SerialEntry = { serial: string; mac: string };

type ProductRow = {
  name: string; brand: string; model: string;
  productType: "equipment" | "fiber";
  categoryId: string; subCategoryId: string;
  condition: "new" | "used";
  hasSerialMac: boolean; quantity: number;
  serialEntries: SerialEntry[];
  purchasePrice: string; salePrice: string; defaultAgentCommission: string; notes: string;
  meterStart: string; meterEnd: string;
};

function makeProductRow(): ProductRow {
  return {
    name: "", brand: "", model: "",
    productType: "equipment", categoryId: "", subCategoryId: "",
    condition: "new", hasSerialMac: false, quantity: 1,
    serialEntries: [{ serial: "", mac: "" }],
    purchasePrice: "", salePrice: "", defaultAgentCommission: "", notes: "",
    meterStart: "", meterEnd: "",
  };
}

/** Derived length in meters from start/end; 0 if not set */
function derivedLength(meterStart: string, meterEnd: string): number {
  const s = Number(meterStart);
  const e = Number(meterEnd);
  return meterStart !== "" && meterEnd !== "" && !isNaN(s) && !isNaN(e) ? Math.abs(e - s) : 0;
}

function makeEntries(n: number): SerialEntry[] {
  return Array.from({ length: n }, () => ({ serial: "", mac: "" }));
}

// ─── SerialList — expandable serial/MAC display ───────────────────────────────

function SerialList({ serials, macs, previewCount = 3 }: {
  serials: string[]; macs: string[]; previewCount?: number;
}) {
  const [showAll, setShowAll] = useState(false);
  const items = serials.length > 0 ? serials : macs;
  const label = serials.length > 0 ? "S/N" : "MAC";
  if (items.length === 0) return null;
  const visible = showAll ? items : items.slice(0, previewCount);
  const hidden = items.length - previewCount;
  return (
    <div className="mt-1 space-y-0.5">
      {visible.map((v, i) => (
        <div key={i} className="font-mono text-[10px] text-muted-foreground leading-tight">
          <span className="text-foreground/40 mr-1">{label}</span>{v}
          {macs.length > 0 && serials.length > 0 && macs[i] && (
            <span className="ml-2 text-foreground/40">MAC <span className="text-muted-foreground">{macs[i]}</span></span>
          )}
        </div>
      ))}
      {items.length > previewCount && (
        <button
          onClick={(e) => { e.stopPropagation(); setShowAll(v => !v); }}
          className="text-[10px] text-primary font-medium hover:underline mt-0.5"
        >
          {showAll ? "▲ show less" : `▼ +${hidden} more`}
        </button>
      )}
    </div>
  );
}

// ─── Invoice number auto-generate ────────────────────────────────────────────

function generateNextInvoiceNumber(purchases: PurchaseEntry[]): string {
  let max = 0;
  for (const p of purchases) {
    if (!p.invoiceNumber) continue;
    const match = p.invoiceNumber.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > max) max = n;
    }
  }
  return String(max + 1).padStart(3, "0");
}

// ─── Duplicate detection helpers ─────────────────────────────────────────────

/** Compute sets of duplicate serials/MACs across all rows in the form */
function computeFormDuplicates(rows: ProductRow[]) {
  const seenSerials = new Map<string, number>(); // value -> count
  const seenMACs = new Map<string, number>();

  for (const row of rows) {
    if (!row.hasSerialMac) continue;
    for (const se of row.serialEntries) {
      const s = se.serial.trim();
      const m = se.mac.trim();
      if (s) seenSerials.set(s, (seenSerials.get(s) ?? 0) + 1);
      if (m) seenMACs.set(m, (seenMACs.get(m) ?? 0) + 1);
    }
  }

  const dupSerials = new Set<string>();
  const dupMACs = new Set<string>();
  seenSerials.forEach((count, v) => { if (count > 1) dupSerials.add(v); });
  seenMACs.forEach((count, v) => { if (count > 1) dupMACs.add(v); });
  return { dupSerials, dupMACs };
}

// ─── Invoice Modal ────────────────────────────────────────────────────────────

function InvoiceModal({ entry, cats, onClose }: {
  entry: PurchaseEntry;
  cats: any[];
  onClose: () => void;
}) {
  function getCatName(id: number | null | undefined) {
    if (!id) return null;
    return cats.find((c) => c.id === id)?.name ?? null;
  }

  const totalBuy  = entry.products.reduce((s, p) => s + (p.purchasePrice ?? 0), 0);
  const totalSell = entry.products.reduce((s, p) => s + (p.salePrice      ?? 0), 0);
  const profit    = totalSell - totalBuy;

  function handlePrint() {
    window.print();
  }

  // Group products by name+brand+model for the summary line
  const grouped = new Map<string, { name: string; brand: string | null; model: string | null; count: number }>();
  for (const p of entry.products) {
    const key = [p.name, p.brand ?? "", p.model ?? ""].join("|").toLowerCase();
    if (!grouped.has(key)) grouped.set(key, { name: p.name, brand: p.brand ?? null, model: p.model ?? null, count: 0 });
    grouped.get(key)!.count++;
  }

  return (
    <>
      {/* Print-only root — visible only when window.print() is called */}
      <div id="invoice-print-root" className="hidden p-8 font-sans text-sm text-black bg-white">
        {/* Header */}
        <div className="flex justify-between items-start mb-6 border-b pb-4">
          <div>
            <h1 className="text-2xl font-bold">Lumina Inventory</h1>
            <p className="text-gray-500 text-xs mt-0.5">ISP Inventory Management System</p>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold text-gray-800">
              {entry.invoiceNumber ? `INV-${entry.invoiceNumber}` : "PURCHASE RECORD"}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Date: {fmtDate(entry.purchaseDate)}</p>
            {entry.vendor && <p className="text-xs text-gray-500">Vendor: {entry.vendor.name}</p>}
            {entry.addedBy && <p className="text-xs text-gray-500">Added by: {entry.addedBy.name}</p>}
          </div>
        </div>

        {/* Products table */}
        <table className="w-full text-xs border-collapse mb-6">
          <thead>
            <tr className="bg-gray-100 text-left">
              <th className="border border-gray-300 px-3 py-2">#</th>
              <th className="border border-gray-300 px-3 py-2">Product</th>
              <th className="border border-gray-300 px-3 py-2">Category</th>
              <th className="border border-gray-300 px-3 py-2">Condition</th>
              <th className="border border-gray-300 px-3 py-2">Serial / MAC</th>
              <th className="border border-gray-300 px-3 py-2 text-right">Buy Price</th>
              <th className="border border-gray-300 px-3 py-2 text-right">Sell Price</th>
            </tr>
          </thead>
          <tbody>
            {entry.products.map((p, i) => (
              <tr key={p.id} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                <td className="border border-gray-300 px-3 py-1.5 text-gray-500">{i + 1}</td>
                <td className="border border-gray-300 px-3 py-1.5">
                  <span className="font-medium">{p.name}</span>
                  {(p.brand || p.model) && (
                    <span className="text-gray-500"> · {[p.brand, p.model].filter(Boolean).join(" / ")}</span>
                  )}
                </td>
                <td className="border border-gray-300 px-3 py-1.5 text-gray-600">
                  {[getCatName(p.categoryId), getCatName(p.subCategoryId)].filter(Boolean).join(" › ") || p.category}
                </td>
                <td className="border border-gray-300 px-3 py-1.5 capitalize">{p.condition ?? "new"}</td>
                <td className="border border-gray-300 px-3 py-1.5 font-mono text-[10px]">
                  {p.serialNumber ?? "—"}
                  {p.macAddress && <div className="text-gray-500">{p.macAddress}</div>}
                </td>
                <td className="border border-gray-300 px-3 py-1.5 text-right">{fmtCurrency(p.purchasePrice ?? 0)}</td>
                <td className="border border-gray-300 px-3 py-1.5 text-right">{fmtCurrency(p.salePrice ?? 0)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-gray-100 font-semibold">
              <td colSpan={5} className="border border-gray-300 px-3 py-2 text-right">Total ({entry.products.length} items)</td>
              <td className="border border-gray-300 px-3 py-2 text-right">{fmtCurrency(totalBuy)}</td>
              <td className="border border-gray-300 px-3 py-2 text-right">{fmtCurrency(totalSell)}</td>
            </tr>
            <tr className="bg-gray-50">
              <td colSpan={6} className="border border-gray-300 px-3 py-2 text-right text-gray-600">Profit / Margin</td>
              <td className={`border border-gray-300 px-3 py-2 text-right font-bold ${profit >= 0 ? "text-green-700" : "text-red-600"}`}>
                {profit >= 0 ? "+" : ""}{fmtCurrency(profit)}
              </td>
            </tr>
          </tfoot>
        </table>

        {entry.notes && (
          <p className="text-xs text-gray-500 border-t pt-3">Notes: {entry.notes}</p>
        )}
        <p className="text-[10px] text-gray-400 mt-8 text-center border-t pt-3">
          Generated by Lumina Inventory Manager · {new Date().toLocaleString("en-BD")}
        </p>
      </div>

      {/* Screen preview dialog */}
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              {entry.invoiceNumber ? `Invoice — INV-${entry.invoiceNumber}` : "Purchase Record"}
            </DialogTitle>
          </DialogHeader>

          {/* Preview body */}
          <div className="border rounded-lg p-6 bg-white text-sm font-sans text-black space-y-4">
            {/* Invoice header */}
            <div className="flex justify-between items-start border-b pb-4">
              <div>
                <h2 className="text-xl font-bold">Lumina Inventory</h2>
                <p className="text-gray-500 text-xs mt-0.5">ISP Inventory Management System</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-gray-800 text-lg">
                  {entry.invoiceNumber ? `INV-${entry.invoiceNumber}` : "PURCHASE RECORD"}
                </p>
                <p className="text-xs text-gray-500">Date: {fmtDate(entry.purchaseDate)}</p>
                {entry.vendor && <p className="text-xs text-gray-500">Vendor: {entry.vendor.name}</p>}
                {entry.addedBy && <p className="text-xs text-gray-500">Added by: {entry.addedBy.name}</p>}
              </div>
            </div>

            {/* Summary pills */}
            <div className="flex flex-wrap gap-2 text-xs">
              {Array.from(grouped.values()).map((g, i) => (
                <span key={i} className="inline-flex items-center gap-1 bg-gray-100 border rounded px-2 py-0.5 font-medium">
                  {g.name}
                  {(g.brand || g.model) && <span className="text-gray-500 font-normal">({[g.brand, g.model].filter(Boolean).join(" · ")})</span>}
                  <span className="text-blue-600 font-bold ml-1">{g.count} pcs</span>
                </span>
              ))}
            </div>

            {/* Products table */}
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50 text-left">
                  <th className="border border-gray-200 px-3 py-2 font-medium">#</th>
                  <th className="border border-gray-200 px-3 py-2 font-medium">Product</th>
                  <th className="border border-gray-200 px-3 py-2 font-medium">Category</th>
                  <th className="border border-gray-200 px-3 py-2 font-medium">Cond.</th>
                  <th className="border border-gray-200 px-3 py-2 font-medium">Serial / MAC</th>
                  <th className="border border-gray-200 px-3 py-2 font-medium text-right">Buy</th>
                  <th className="border border-gray-200 px-3 py-2 font-medium text-right">Sell</th>
                </tr>
              </thead>
              <tbody>
                {entry.products.map((p, i) => (
                  <tr key={p.id} className={i % 2 === 0 ? "" : "bg-gray-50"}>
                    <td className="border border-gray-200 px-3 py-1.5 text-gray-400">{i + 1}</td>
                    <td className="border border-gray-200 px-3 py-1.5">
                      <span className="font-medium">{p.name}</span>
                      {(p.brand || p.model) && (
                        <span className="text-gray-500 ml-1 text-[11px]">{[p.brand, p.model].filter(Boolean).join(" / ")}</span>
                      )}
                    </td>
                    <td className="border border-gray-200 px-3 py-1.5 text-gray-500">
                      {[getCatName(p.categoryId), getCatName(p.subCategoryId)].filter(Boolean).join(" › ") || p.category}
                    </td>
                    <td className="border border-gray-200 px-3 py-1.5 capitalize text-gray-600">{p.condition ?? "new"}</td>
                    <td className="border border-gray-200 px-3 py-1.5 font-mono text-[10px]">
                      {p.serialNumber ?? <span className="text-gray-400">—</span>}
                      {p.macAddress && <div className="text-gray-400">{p.macAddress}</div>}
                    </td>
                    <td className="border border-gray-200 px-3 py-1.5 text-right">{fmtCurrency(p.purchasePrice ?? 0)}</td>
                    <td className="border border-gray-200 px-3 py-1.5 text-right">{fmtCurrency(p.salePrice ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 font-semibold text-xs">
                  <td colSpan={5} className="border border-gray-200 px-3 py-2 text-right text-gray-600">Total ({entry.products.length} items)</td>
                  <td className="border border-gray-200 px-3 py-2 text-right">{fmtCurrency(totalBuy)}</td>
                  <td className="border border-gray-200 px-3 py-2 text-right">{fmtCurrency(totalSell)}</td>
                </tr>
                <tr className="text-xs">
                  <td colSpan={6} className="border border-gray-200 px-3 py-2 text-right text-gray-500">Profit</td>
                  <td className={`border border-gray-200 px-3 py-2 text-right font-bold ${profit >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                    {profit >= 0 ? "+" : ""}{fmtCurrency(profit)}
                  </td>
                </tr>
              </tfoot>
            </table>

            {entry.notes && (
              <p className="text-xs text-gray-500 border-t pt-3">📝 Notes: {entry.notes}</p>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={onClose}>Close</Button>
            <Button onClick={handlePrint}>
              <Printer className="h-4 w-4 mr-2" /> Print / Save as PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─── Purchase Entry collapsible row ──────────────────────────────────────────

function PurchaseRow({ entry, cats, vendors, canEdit, canDelete, onDeleteEntry, onEditSaved }: {
  entry: PurchaseEntry; cats: any[]; vendors: any[]; canEdit: boolean; canDelete: boolean;
  onDeleteEntry: (id: number) => void;
  onEditSaved: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [grouped, setGrouped] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  function getCatName(id: number | null | undefined) {
    if (!id) return null;
    return cats.find((c) => c.id === id)?.name ?? null;
  }

  const totalBuy = entry.products.reduce((s, p) => s + (p.purchasePrice ?? 0), 0);
  const totalSell = entry.products.reduce((s, p) => s + (p.salePrice ?? 0), 0);
  const profit = totalSell - totalBuy;

  return (
    <div className="border rounded-lg overflow-hidden">
      <div
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 bg-muted/30 hover:bg-muted/50 transition-colors text-left cursor-pointer"
      >
        {expanded
          ? <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
          : <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />}

        <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
        <span className="font-semibold text-sm truncate">
          {entry.invoiceNumber ? `INV-${entry.invoiceNumber}` : "No Invoice"}
        </span>
        <span className="text-muted-foreground text-xs flex items-center gap-1">
          <CalendarDays className="h-3 w-3" />{fmtDate(entry.purchaseDate)}
        </span>

        {entry.vendor && (
          <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0">
            <Building2 className="h-3 w-3" />{entry.vendor.name}
          </span>
        )}

        <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0 flex-wrap">
          <User className="h-3 w-3" />{entry.addedBy?.name ?? "System"}
          {entry.addedBy?.role && <RoleBadge role={entry.addedBy.role} />}
        </span>

        <div className="flex items-center gap-3 ml-auto shrink-0">
          <Badge variant="secondary" className="text-xs">{entry.products.length} items</Badge>
          <span className="text-xs text-muted-foreground">Buy: {fmtCurrency(totalBuy)}</span>
          <span className="text-xs text-muted-foreground">Sell: {fmtCurrency(totalSell)}</span>
          <span className={`text-xs font-medium ${profit >= 0 ? "text-emerald-600" : "text-red-500"}`}>
            {profit >= 0 ? "+" : ""}{fmtCurrency(profit)}
          </span>
        </div>

        <button
          onClick={(e) => { e.stopPropagation(); setInvoiceOpen(true); }}
          className="p-1 rounded hover:bg-violet-100 text-violet-600 shrink-0"
          title="Generate invoice"
        >
          <Printer className="h-3.5 w-3.5" />
        </button>

        {canEdit && (
          <button
            onClick={(e) => { e.stopPropagation(); setEditOpen(true); }}
            className="p-1 rounded hover:bg-blue-100 text-blue-600 shrink-0"
            title="Edit purchase entry"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
        {canDelete && (
          <button
            onClick={(e) => { e.stopPropagation(); onDeleteEntry(entry.id); }}
            className="p-1 rounded hover:bg-destructive/10 text-destructive shrink-0"
            title="Delete purchase entry"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {expanded && (
        <div>
          {/* ── Per-invoice product summary ── */}
          {(() => {
            const grouped = new Map<string, {
              name: string; brand: string | null; model: string | null;
              count: number; totalMeters: number; isFiber: boolean;
            }>();
            for (const p of entry.products) {
              const key = [p.name, p.brand ?? "", p.model ?? ""].join("|").toLowerCase();
              const isFiber = (p as any).unit === "meter" || p.category === "fiber";
              if (!grouped.has(key)) grouped.set(key, { name: p.name, brand: p.brand ?? null, model: p.model ?? null, count: 0, totalMeters: 0, isFiber });
              const g = grouped.get(key)!;
              g.count++;
              if (isFiber && (p as any).lengthMeters) g.totalMeters += Number((p as any).lengthMeters);
            }
            const rows = Array.from(grouped.values()).sort((a, b) => b.count - a.count);
            return (
              <div className="flex flex-wrap gap-2 px-4 py-2 bg-muted/10 border-t border-b text-xs">
                <span className="text-muted-foreground font-medium shrink-0">Products:</span>
                {rows.map((r, i) => (
                  <span key={i} className="inline-flex items-center gap-1 bg-background border rounded px-2 py-0.5 font-medium">
                    {r.name}
                    {(r.brand || r.model) && (
                      <span className="text-muted-foreground font-normal">({[r.brand, r.model].filter(Boolean).join(" · ")})</span>
                    )}
                    {r.isFiber
                      ? <span className="text-blue-600 font-bold ml-1">{r.totalMeters > 0 ? `${r.totalMeters} m` : `${r.count} drum`}</span>
                      : <span className="text-primary font-bold ml-1">{r.count} pcs</span>
                    }
                  </span>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {expanded && (
        <div className="overflow-x-auto">
          {/* View toggle */}
          <div className="flex items-center justify-end gap-2 px-4 py-1.5 border-t bg-muted/5">
            <span className="text-[11px] text-muted-foreground">View:</span>
            <button
              onClick={() => setGrouped(true)}
              className={`text-[11px] px-2 py-0.5 rounded font-medium transition-colors ${grouped ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              Grouped
            </button>
            <button
              onClick={() => setGrouped(false)}
              className={`text-[11px] px-2 py-0.5 rounded font-medium transition-colors ${!grouped ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              Individual
            </button>
          </div>

          {grouped ? (
            /* ── Grouped view ── */
            (() => {
              type GroupKey = string;
              type Group = {
                name: string; brand: string | null; model: string | null;
                category: string; categoryId: number | null; subCategoryId: number | null;
                condition: string; purchasePrice: number; salePrice: number;
                statuses: Record<string, number>; qty: number;
                serials: string[]; macs: string[];
                isFiber: boolean; totalMeters: number;
              };
              const groups = new Map<GroupKey, Group>();
              for (const p of entry.products) {
                const key = [
                  p.name, p.brand ?? "", p.model ?? "",
                  p.condition ?? "", p.purchasePrice ?? 0, p.salePrice ?? 0,
                ].join("|").toLowerCase();
                const isFiber = (p as any).unit === "meter" || p.category === "fiber";
                if (!groups.has(key)) {
                  groups.set(key, {
                    name: p.name, brand: p.brand ?? null, model: p.model ?? null,
                    category: p.category, categoryId: p.categoryId ?? null,
                    subCategoryId: p.subCategoryId ?? null,
                    condition: p.condition ?? "new",
                    purchasePrice: p.purchasePrice ?? 0,
                    salePrice: p.salePrice ?? 0,
                    statuses: {}, qty: 0, serials: [], macs: [],
                    isFiber, totalMeters: 0,
                  });
                }
                const g = groups.get(key)!;
                g.qty++;
                if (isFiber && (p as any).lengthMeters) g.totalMeters += Number((p as any).lengthMeters);
                const st = p.status ?? "in_stock";
                g.statuses[st] = (g.statuses[st] ?? 0) + 1;
                if (p.serialNumber) g.serials.push(p.serialNumber);
                if (p.macAddress) g.macs.push(p.macAddress);
              }
              const rows = Array.from(groups.values());
              return (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/10 text-muted-foreground">
                      <th className="text-left px-4 py-2 font-medium">Product / Brand / Model</th>
                      <th className="text-left px-4 py-2 font-medium">Type / Category</th>
                      <th className="text-left px-4 py-2 font-medium">Condition</th>
                      <th className="text-right px-4 py-2 font-medium">Qty / Length</th>
                      <th className="text-right px-4 py-2 font-medium">Buy (ea)</th>
                      <th className="text-right px-4 py-2 font-medium">Sell (ea)</th>
                      <th className="text-right px-4 py-2 font-medium">Total Buy</th>
                      <th className="text-right px-4 py-2 font-medium">Total Profit</th>
                      <th className="text-left px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((g, i) => {
                      const gProfit = (g.salePrice - g.purchasePrice) * g.qty;
                      return (
                        <tr key={i} className="border-b last:border-0 hover:bg-muted/10">
                          <td className="px-4 py-2.5">
                            <div className="font-medium">{g.name}</div>
                            {(g.brand || g.model) && (
                              <div className="text-muted-foreground">{[g.brand, g.model].filter(Boolean).join(" · ")}</div>
                            )}
                            <SerialList serials={g.serials} macs={g.macs} />
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              <Badge variant="outline" className="capitalize text-[10px] px-1.5">{g.category}</Badge>
                              {getCatName(g.categoryId) && (
                                <Badge variant="secondary" className="text-[10px] px-1.5">{getCatName(g.categoryId)}</Badge>
                              )}
                              {getCatName(g.subCategoryId) && (
                                <Badge className="text-[10px] px-1.5 bg-primary/10 text-primary border border-primary/20 hover:bg-primary/10">
                                  {getCatName(g.subCategoryId)}
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${
                              g.condition === "used"
                                ? "bg-orange-50 text-orange-700 border-orange-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}>
                              {g.condition === "used" ? "Used" : "New"}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-bold text-primary">
                            {g.isFiber
                              ? <span>{g.totalMeters > 0 ? `${g.totalMeters} m` : `${g.qty} drum`}</span>
                              : g.qty}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {g.isFiber && g.totalMeters > 0
                              ? <span title={`${fmtCurrency(g.purchasePrice)} total`} className="text-muted-foreground text-[10px]">
                                  {(g.purchasePrice / g.totalMeters).toFixed(1)} ৳/m
                                </span>
                              : fmtCurrency(g.purchasePrice)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {g.isFiber && g.totalMeters > 0
                              ? <span title={`${fmtCurrency(g.salePrice)} total`} className="text-muted-foreground text-[10px]">
                                  {(g.salePrice / g.totalMeters).toFixed(1)} ৳/m
                                </span>
                              : fmtCurrency(g.salePrice)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium">{fmtCurrency(g.purchasePrice * g.qty)}</td>
                          <td className={`px-4 py-2.5 text-right font-medium ${gProfit >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                            {gProfit >= 0 ? "+" : ""}{fmtCurrency(gProfit)}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              {Object.entries(g.statuses).map(([st, cnt]) => (
                                <span key={st} className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${STATUS_COLORS[st] ?? ""}`}>
                                  {cnt > 1 && <span className="font-bold">{cnt}×</span>}
                                  {st.replace("_", " ")}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t bg-muted/20 font-semibold text-xs">
                      <td colSpan={3} className="px-4 py-2 text-muted-foreground">{entry.products.length} products total ({rows.length} {rows.length === 1 ? "type" : "types"})</td>
                      <td className="px-4 py-2 text-right text-primary">{entry.products.length}</td>
                      <td colSpan={2} />
                      <td className="px-4 py-2 text-right">{fmtCurrency(totalBuy)}</td>
                      <td className={`px-4 py-2 text-right ${profit >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                        {profit >= 0 ? "+" : ""}{fmtCurrency(profit)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              );
            })()
          ) : (
            /* ── Individual view ── */
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-muted/10 text-muted-foreground">
                  <th className="text-left px-4 py-2 font-medium">Product / Brand / Model</th>
                  <th className="text-left px-4 py-2 font-medium">Type / Category</th>
                  <th className="text-left px-4 py-2 font-medium">Condition</th>
                  <th className="text-left px-4 py-2 font-medium">Serial / MAC</th>
                  <th className="text-right px-4 py-2 font-medium">Buy</th>
                  <th className="text-right px-4 py-2 font-medium">Sell</th>
                  <th className="text-right px-4 py-2 font-medium">Profit</th>
                  <th className="text-left px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {entry.products.map((p) => {
                  const pProfit = (p.salePrice ?? 0) - (p.purchasePrice ?? 0);
                  return (
                    <tr key={p.id} className="border-b last:border-0 hover:bg-muted/10">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-sm">{p.name}</div>
                        {(p.brand || p.model) && (
                          <div className="text-muted-foreground">{[p.brand, p.model].filter(Boolean).join(" · ")}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="outline" className="capitalize text-[10px] px-1.5">{p.category}</Badge>
                          {getCatName(p.categoryId) && (
                            <Badge variant="secondary" className="text-[10px] px-1.5">{getCatName(p.categoryId)}</Badge>
                          )}
                          {getCatName(p.subCategoryId) && (
                            <Badge className="text-[10px] px-1.5 bg-primary/10 text-primary border border-primary/20 hover:bg-primary/10">
                              {getCatName(p.subCategoryId)}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${
                          p.condition === "used"
                            ? "bg-orange-50 text-orange-700 border-orange-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}>
                          {p.condition === "used" ? "Used" : "New"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono">
                        {p.serialNumber ? <div>{p.serialNumber}</div> : <span className="text-muted-foreground">—</span>}
                        {p.macAddress && <div className="text-muted-foreground text-[10px]">{p.macAddress}</div>}
                      </td>
                      <td className="px-4 py-2.5 text-right">{fmtCurrency(p.purchasePrice ?? 0)}</td>
                      <td className="px-4 py-2.5 text-right">{fmtCurrency(p.salePrice ?? 0)}</td>
                      <td className={`px-4 py-2.5 text-right font-medium ${pProfit >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                        {pProfit >= 0 ? "+" : ""}{fmtCurrency(pProfit)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${STATUS_COLORS[p.status ?? "in_stock"]}`}>
                          {(p.status ?? "in_stock").replace("_", " ")}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t bg-muted/20 font-semibold text-xs">
                  <td colSpan={4} className="px-4 py-2 text-muted-foreground">{entry.products.length} products total</td>
                  <td className="px-4 py-2 text-right">{fmtCurrency(totalBuy)}</td>
                  <td className="px-4 py-2 text-right">{fmtCurrency(totalSell)}</td>
                  <td className={`px-4 py-2 text-right ${profit >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                    {profit >= 0 ? "+" : ""}{fmtCurrency(profit)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          )}

          {entry.notes && (
            <div className="px-4 py-2 text-xs text-muted-foreground border-t bg-muted/5">📝 {entry.notes}</div>
          )}
        </div>
      )}

      {editOpen && (
        <EditPurchaseDialog
          entry={entry}
          vendors={vendors}
          cats={cats}
          onClose={() => setEditOpen(false)}
          onSaved={() => { setEditOpen(false); onEditSaved(); }}
        />
      )}

      {invoiceOpen && (
        <InvoiceModal
          entry={entry}
          cats={cats}
          onClose={() => setInvoiceOpen(false)}
        />
      )}
    </div>
  );
}

// ─── Edit Purchase Dialog ─────────────────────────────────────────────────────

function EditPurchaseDialog({ entry, vendors, cats, onClose, onSaved }: {
  entry: PurchaseEntry;
  vendors: any[];
  cats: any[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const { data: allPurchases } = useListPurchases();
  const { data: allProducts } = useListProducts();

  // Invoice-level state
  const [invoiceNumber, setInvoiceNumber] = useState(entry.invoiceNumber ?? "");
  const [purchaseDate, setPurchaseDate] = useState(entry.purchaseDate ?? "");
  const [vendorId, setVendorId] = useState(entry.vendorId ? String(entry.vendorId) : "none");
  const [entryNotes, setEntryNotes] = useState(entry.notes ?? "");

  // Per-product editable state
  type EditedProduct = {
    name: string; brand: string; model: string;
    purchasePrice: string; salePrice: string;
    condition: string; meterStart: string; meterEnd: string; notes: string;
    hasSerial: boolean; serialNumber: string; macAddress: string;
  };
  const [products, setProducts] = useState<Record<number, EditedProduct>>(() => {
    const init: Record<number, EditedProduct> = {};
    for (const p of entry.products) {
      const sn = (p as any).serialNumber ?? "";
      const mac = (p as any).macAddress ?? "";
      init[p.id] = {
        name: p.name ?? "",
        brand: (p as any).brand ?? "",
        model: (p as any).model ?? "",
        purchasePrice: String(p.purchasePrice ?? 0),
        salePrice: String(p.salePrice ?? 0),
        condition: (p as any).condition ?? "new",
        meterStart: (p as any).meterStart != null ? String((p as any).meterStart) : "",
        meterEnd: (p as any).meterEnd != null ? String((p as any).meterEnd) : "",
        notes: (p as any).notes ?? "",
        hasSerial: !!(sn || mac),
        serialNumber: sn,
        macAddress: mac,
      };
    }
    return init;
  });

  function setProductField(id: number, field: keyof EditedProduct, value: string) {
    setProducts((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  }

  // IDs of the products being edited — their own existing serials/MACs are valid to keep
  const ownProductIds = useMemo(() => new Set(entry.products.map((p) => p.id)), [entry.products]);

  // DB sets: all serials/MACs in inventory excluding this entry's own products
  const dbSerials = useMemo(() => {
    const s = new Set<string>();
    (allProducts ?? []).forEach((p) => {
      if (!ownProductIds.has(p.id) && p.serialNumber) s.add(p.serialNumber.trim());
    });
    return s;
  }, [allProducts, ownProductIds]);

  const dbMACs = useMemo(() => {
    const s = new Set<string>();
    (allProducts ?? []).forEach((p) => {
      if (!ownProductIds.has(p.id) && p.macAddress) s.add(p.macAddress.trim());
    });
    return s;
  }, [allProducts, ownProductIds]);

  // Within-dialog duplicates: two products in this entry share the same serial/MAC
  const { dupSerials, dupMACs } = useMemo(() => {
    const seenSN = new Map<string, number>();
    const seenMAC = new Map<string, number>();
    Object.values(products).forEach((ep) => {
      if (!ep.hasSerial) return;
      const sn = ep.serialNumber.trim();
      const mac = ep.macAddress.trim();
      if (sn) seenSN.set(sn, (seenSN.get(sn) ?? 0) + 1);
      if (mac) seenMAC.set(mac, (seenMAC.get(mac) ?? 0) + 1);
    });
    const dupSerials = new Set<string>();
    const dupMACs = new Set<string>();
    seenSN.forEach((n, v) => { if (n > 1) dupSerials.add(v); });
    seenMAC.forEach((n, v) => { if (n > 1) dupMACs.add(v); });
    return { dupSerials, dupMACs };
  }, [products]);

  const hasDuplicates = useMemo(() => {
    if (dupSerials.size > 0 || dupMACs.size > 0) return true;
    return Object.values(products).some((ep) => {
      if (!ep.hasSerial) return false;
      const sn = ep.serialNumber.trim();
      const mac = ep.macAddress.trim();
      return (sn && dbSerials.has(sn)) || (mac && dbMACs.has(mac));
    });
  }, [products, dupSerials, dupMACs, dbSerials, dbMACs]);

  function getSnError(sn: string): string | null {
    const v = sn.trim();
    if (!v) return null;
    if (dbSerials.has(v)) return "Already in inventory";
    if (dupSerials.has(v)) return "Duplicate in this entry";
    return null;
  }
  function getMacError(mac: string): string | null {
    const v = mac.trim();
    if (!v) return null;
    if (dbMACs.has(v)) return "Already in inventory";
    if (dupMACs.has(v)) return "Duplicate in this entry";
    return null;
  }

  async function handleSave() {
    if (hasDuplicates) {
      toast({ title: "Duplicate serial/MAC আছে — ঠিক করুন", variant: "destructive" });
      return;
    }
    setSaving(true);
    const token = localStorage.getItem("isp_token");
    const headers = {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    try {
      // 1. Patch the purchase entry header
      const entryRes = await fetch(`/api/purchases/${entry.id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          invoiceNumber: invoiceNumber || null,
          purchaseDate,
          vendorId: vendorId && vendorId !== "none" ? Number(vendorId) : null,
          notes: entryNotes || null,
        }),
      });
      if (!entryRes.ok) throw new Error("Failed to update invoice");

      // 2. Patch each product
      await Promise.all(
        entry.products.map(async (p) => {
          const ep = products[p.id];
          if (!ep) return;
          const pIsFiber = (p as any).unit === "meter" || (p as any).category === "fiber";
          const res = await fetch(`/api/products/${p.id}`, {
            method: "PATCH",
            headers,
            body: JSON.stringify({
              name: ep.name,
              brand: ep.brand || null,
              model: ep.model || null,
              purchasePrice: Number(ep.purchasePrice) || 0,
              salePrice: Number(ep.salePrice) || 0,
              condition: ep.condition,
              ...(pIsFiber ? {
                meterStart: ep.meterStart !== "" ? Number(ep.meterStart) : null,
                meterEnd: ep.meterEnd !== "" ? Number(ep.meterEnd) : null,
              } : {}),
              notes: ep.notes || null,
              serialNumber: ep.hasSerial && ep.serialNumber.trim() ? ep.serialNumber.trim() : null,
              macAddress: ep.hasSerial && ep.macAddress.trim() ? ep.macAddress.trim() : null,
            }),
          });
          if (!res.ok) throw new Error(`Failed to update product ${p.id}`);
        })
      );

      toast({ title: "Purchase entry updated successfully" });
      onSaved();
    } catch (err: any) {
      toast({ title: err.message ?? "Failed to save", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-4 w-4" />
            Edit Purchase Entry
            {entry.invoiceNumber && (
              <span className="text-muted-foreground font-normal text-sm">— INV-{entry.invoiceNumber}</span>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* ── Invoice header fields ── */}
          <div className="border rounded-lg p-4 space-y-3 bg-muted/5">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Invoice Details</div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Invoice Number</Label>
                <div className="flex gap-1">
                  <Input
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="e.g. INV-001"
                    className="h-8 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setInvoiceNumber(generateNextInvoiceNumber(allPurchases ?? []))}
                    className="h-8 px-2 rounded border border-input bg-background hover:bg-violet-50 hover:border-violet-400 hover:text-violet-700 text-muted-foreground transition-colors shrink-0"
                    title="Auto-generate next invoice number"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Purchase Date</Label>
                <Input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Vendor</Label>
                <Select value={vendorId} onValueChange={setVendorId}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {vendors.map((v) => (
                      <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Textarea
                value={entryNotes}
                onChange={(e) => setEntryNotes(e.target.value)}
                placeholder="Optional notes..."
                className="text-xs min-h-[50px] resize-none"
              />
            </div>
          </div>

          {/* ── Products ── */}
          <div className="border rounded-lg overflow-hidden">
            <div className="px-4 py-2 bg-muted/10 border-b text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Products ({entry.products.length})
            </div>
            <div className="divide-y">
              {entry.products.map((p) => {
                const ep = products[p.id];
                if (!ep) return null;
                const isFiber = (p as any).unit === "meter" || (p as any).category === "fiber";
                const epDerivedLen = derivedLength(ep.meterStart, ep.meterEnd);
                const perMeter = isFiber && epDerivedLen > 0 && Number(ep.purchasePrice) > 0
                  ? (Number(ep.purchasePrice) / epDerivedLen).toFixed(2)
                  : null;

                return (
                  <div key={p.id} className="p-3 space-y-2 hover:bg-muted/5">
                    {/* Name / Brand / Model */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Product Name</Label>
                        <Input value={ep.name} onChange={(e) => setProductField(p.id, "name", e.target.value)} className="h-7 text-xs" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Brand</Label>
                        <Input value={ep.brand} onChange={(e) => setProductField(p.id, "brand", e.target.value)} className="h-7 text-xs" placeholder="—" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Model</Label>
                        <Input value={ep.model} onChange={(e) => setProductField(p.id, "model", e.target.value)} className="h-7 text-xs" placeholder="—" />
                      </div>
                    </div>
                    {/* Prices + condition + fiber length */}
                    <div className="flex flex-wrap items-end gap-2">
                      {isFiber && (
                        <div className="space-y-1">
                          <Label className="text-[10px] text-muted-foreground flex items-center gap-1">
                            <span className="text-[9px] bg-blue-100 text-blue-700 border border-blue-200 rounded px-1">FIBER</span>
                            Meter Range
                          </Label>
                          <div className="flex items-center gap-1">
                            <Input
                              type="number" min={0}
                              value={ep.meterStart}
                              onChange={(e) => setProductField(p.id, "meterStart", e.target.value)}
                              placeholder="Start" className="h-7 text-xs w-20"
                            />
                            <span className="text-muted-foreground text-xs">–</span>
                            <Input
                              type="number" min={0}
                              value={ep.meterEnd}
                              onChange={(e) => setProductField(p.id, "meterEnd", e.target.value)}
                              placeholder="End" className="h-7 text-xs w-20"
                            />
                          </div>
                          {epDerivedLen > 0 && (
                            <p className="text-[10px] text-blue-600 font-medium">= {epDerivedLen} m</p>
                          )}
                        </div>
                      )}
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Buy Price (৳)</Label>
                        <Input
                          type="number" min={0}
                          value={ep.purchasePrice}
                          onChange={(e) => setProductField(p.id, "purchasePrice", e.target.value)}
                          className="h-7 text-xs w-28"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Sell Price (৳)</Label>
                        <Input
                          type="number" min={0}
                          value={ep.salePrice}
                          onChange={(e) => setProductField(p.id, "salePrice", e.target.value)}
                          className="h-7 text-xs w-28"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Condition</Label>
                        <div className="flex gap-1">
                          {(["new", "used"] as const).map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setProductField(p.id, "condition", c)}
                              className={`h-7 px-2 text-xs rounded border transition-colors ${
                                ep.condition === c
                                  ? c === "new"
                                    ? "bg-emerald-100 text-emerald-700 border-emerald-300 font-medium"
                                    : "bg-orange-100 text-orange-700 border-orange-300 font-medium"
                                  : "bg-background text-muted-foreground border-input hover:bg-muted/30"
                              }`}
                            >
                              {c === "new" ? "✓ New" : "↺ Used"}
                            </button>
                          ))}
                        </div>
                      </div>
                      {perMeter && (
                        <div className="text-[10px] text-blue-600 font-medium self-end pb-1.5">
                          ≈ {perMeter} ৳/m
                        </div>
                      )}
                      <div className="ml-auto text-[10px] text-right self-end pb-1.5 space-y-0.5">
                        {Number(ep.purchasePrice) > 0 && Number(ep.salePrice) > 0 && (
                          <div className={Number(ep.salePrice) >= Number(ep.purchasePrice) ? "text-emerald-600 font-medium" : "text-red-500 font-medium"}>
                            {Number(ep.salePrice) >= Number(ep.purchasePrice) ? "+" : ""}{fmtCurrency(Number(ep.salePrice) - Number(ep.purchasePrice))} profit
                          </div>
                        )}
                      </div>
                    </div>
                    {/* Serial / MAC toggle */}
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => setProducts((prev) => ({
                          ...prev,
                          [p.id]: { ...prev[p.id], hasSerial: !prev[p.id].hasSerial },
                        }))}
                        className={`flex items-center gap-1.5 text-[10px] px-2 py-1 rounded border transition-colors font-medium ${
                          ep.hasSerial
                            ? "bg-violet-50 border-violet-300 text-violet-700"
                            : "bg-muted/30 border-input text-muted-foreground hover:border-violet-300 hover:text-violet-600"
                        }`}
                      >
                        <span className={`w-3 h-3 rounded-sm border flex items-center justify-center shrink-0 ${ep.hasSerial ? "bg-violet-600 border-violet-600" : "border-input"}`}>
                          {ep.hasSerial && <Check className="h-2 w-2 text-white" />}
                        </span>
                        Has serial number / MAC Address
                      </button>
                      {ep.hasSerial && (
                        <div className="space-y-1 pl-1">
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-0.5">
                              <Label className="text-[10px] text-muted-foreground">Serial Number</Label>
                              <Input
                                value={ep.serialNumber}
                                onChange={(e) => setProductField(p.id, "serialNumber", e.target.value)}
                                placeholder="SN-XXXXXX"
                                className={`h-7 text-xs font-mono ${getSnError(ep.serialNumber) ? "border-destructive focus-visible:ring-destructive" : ""}`}
                              />
                              {getSnError(ep.serialNumber) && (
                                <p className="text-[10px] text-destructive flex items-center gap-1">
                                  <AlertTriangle className="h-2.5 w-2.5 shrink-0" />{getSnError(ep.serialNumber)}
                                </p>
                              )}
                            </div>
                            <div className="space-y-0.5">
                              <Label className="text-[10px] text-muted-foreground">MAC Address</Label>
                              <Input
                                value={ep.macAddress}
                                onChange={(e) => setProductField(p.id, "macAddress", e.target.value)}
                                placeholder="AA:BB:CC:DD:EE:FF"
                                className={`h-7 text-xs font-mono ${getMacError(ep.macAddress) ? "border-destructive focus-visible:ring-destructive" : ""}`}
                              />
                              {getMacError(ep.macAddress) && (
                                <p className="text-[10px] text-destructive flex items-center gap-1">
                                  <AlertTriangle className="h-2.5 w-2.5 shrink-0" />{getMacError(ep.macAddress)}
                                </p>
                              )}
                            </div>
                          </div>
                          {!ep.serialNumber.trim() && !ep.macAddress.trim() && (
                            <p className="text-[10px] text-amber-600">অন্তত একটি মান দিন (Serial বা MAC)</p>
                          )}
                        </div>
                      )}
                    </div>
                    {/* Notes */}
                    <div className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">Notes (optional)</Label>
                      <Input
                        value={ep.notes}
                        onChange={(e) => setProductField(p.id, "notes", e.target.value)}
                        placeholder="—"
                        className="h-7 text-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {hasDuplicates && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>Duplicate serial number বা MAC address আছে। Save করার আগে ঠিক করুন।</span>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || hasDuplicates} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Product Row Editor ───────────────────────────────────────────────────────

function ProductRowEditor({
  row, index, cats, onChange, onRemove, isOnly,
  dupSerials, dupMACs, dbSerials, dbMACs,
}: {
  row: ProductRow; index: number; cats: any[];
  onChange: (row: ProductRow) => void; onRemove: () => void; isOnly: boolean;
  dupSerials: Set<string>; dupMACs: Set<string>;
  dbSerials: Set<string>; dbMACs: Set<string>;
}) {
  const topLevel = cats.filter((c) => c.parentId == null && c.productType === row.productType);
  const subMap: Record<number, any[]> = {};
  cats.filter((c) => c.parentId != null).forEach((c) => {
    if (!subMap[c.parentId!]) subMap[c.parentId!] = [];
    subMap[c.parentId!].push(c);
  });
  const subOptions = row.categoryId ? (subMap[Number(row.categoryId)] ?? []) : [];

  function set(patch: Partial<ProductRow>) { onChange({ ...row, ...patch }); }

  function handleQty(n: number) {
    const qty = Math.max(1, Math.min(100, n));
    const entries = [...row.serialEntries];
    while (entries.length < qty) entries.push({ serial: "", mac: "" });
    set({ quantity: qty, serialEntries: entries.slice(0, qty) });
  }

  function handleSerialToggle(checked: boolean) {
    set({ hasSerialMac: checked, serialEntries: makeEntries(row.quantity) });
  }

  function updateSerial(idx: number, field: "serial" | "mac", val: string) {
    const entries = [...row.serialEntries];
    entries[idx] = { ...entries[idx], [field]: val };
    set({ serialEntries: entries });
  }

  function getSerialError(val: string): string | null {
    if (!val.trim()) return null;
    if (dbSerials.has(val.trim())) return "Already in inventory";
    if (dupSerials.has(val.trim())) return "Duplicate in this purchase";
    return null;
  }

  function getMacError(val: string): string | null {
    if (!val.trim()) return null;
    if (dbMACs.has(val.trim())) return "Already in inventory";
    if (dupMACs.has(val.trim())) return "Duplicate in this purchase";
    return null;
  }

  const buyTotal = (Number(row.purchasePrice) || 0) * row.quantity;
  const sellTotal = (Number(row.salePrice) || 0) * row.quantity;

  return (
    <div className="border rounded-lg p-3 space-y-3 relative">
      {!isOnly && (
        <button type="button" onClick={onRemove}
          className="absolute top-2 right-2 p-1 rounded hover:bg-muted text-muted-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      <div className="text-xs font-semibold text-muted-foreground">Product {index + 1}</div>

      {/* Name + Brand + Model */}
      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Product Name *</Label>
          <Input value={row.name} onChange={(e) => set({ name: e.target.value })}
            placeholder="e.g. ONU" className="h-8 text-xs" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Brand</Label>
          <Input value={row.brand} onChange={(e) => set({ brand: e.target.value })}
            placeholder="e.g. ZTE, TP-Link" className="h-8 text-xs" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Model</Label>
          <Input value={row.model} onChange={(e) => set({ model: e.target.value })}
            placeholder="e.g. F660, TL-OC300" className="h-8 text-xs" />
        </div>
      </div>

      {/* Condition */}
      <div className="flex items-center gap-2">
        <Label className="text-xs w-20 shrink-0">Condition</Label>
        <div className="flex gap-2">
          {(["new", "used"] as const).map((c) => (
            <button key={c} type="button" onClick={() => set({ condition: c })}
              className={`px-3 py-1 rounded text-xs font-medium border transition-colors ${
                row.condition === c
                  ? c === "new"
                    ? "bg-emerald-50 border-emerald-400 text-emerald-700"
                    : "bg-orange-50 border-orange-400 text-orange-700"
                  : "border-border text-muted-foreground hover:bg-muted"
              }`}>
              {c === "new" ? "✓ New" : "↩ Used"}
            </button>
          ))}
        </div>
      </div>

      {/* Type + Category + Sub-category */}
      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Type</Label>
          <Select value={row.productType} onValueChange={(v: any) => set({ productType: v, categoryId: "", subCategoryId: "" })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="equipment">Equipment</SelectItem>
              <SelectItem value="fiber">Fiber</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Category</Label>
          <Select value={row.categoryId} onValueChange={(v) => set({ categoryId: v, subCategoryId: "" })} disabled={topLevel.length === 0}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select..." /></SelectTrigger>
            <SelectContent>
              {topLevel.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Sub-category</Label>
          <Select value={row.subCategoryId} onValueChange={(v) => set({ subCategoryId: v })} disabled={subOptions.length === 0}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder={!row.categoryId ? "—" : "Select..."} /></SelectTrigger>
            <SelectContent>
              {subOptions.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Quantity / Meter range + Prices */}
      <div className="grid grid-cols-3 gap-2">
        {row.productType === "fiber" ? (
          <div className="space-y-1">
            <Label className="text-xs flex items-center gap-1"><Hash className="h-3 w-3" />Meter Range</Label>
            <div className="flex items-center gap-1">
              <Input type="number" min={0} value={row.meterStart}
                onChange={(e) => set({ meterStart: e.target.value })}
                placeholder="Start" className="h-8 text-xs w-full" />
              <span className="text-muted-foreground text-xs shrink-0">–</span>
              <Input type="number" min={0} value={row.meterEnd}
                onChange={(e) => set({ meterEnd: e.target.value })}
                placeholder="End" className="h-8 text-xs w-full" />
            </div>
            {derivedLength(row.meterStart, row.meterEnd) > 0 && (
              <p className="text-[10px] text-blue-600 font-medium">
                = {derivedLength(row.meterStart, row.meterEnd)} m total
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-1">
            <Label className="text-xs flex items-center gap-1"><Hash className="h-3 w-3" />Quantity (pcs)</Label>
            <Input type="number" min={1} max={100} value={row.quantity}
              onChange={(e) => handleQty(Number(e.target.value))} className="h-8 text-xs" />
          </div>
        )}
        <div className="space-y-1">
          <Label className="text-xs">Buy Price (৳)</Label>
          <Input type="number" value={row.purchasePrice}
            onChange={(e) => set({ purchasePrice: e.target.value })} className="h-8 text-xs" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Sell Price (৳)</Label>
          <Input type="number" value={row.salePrice}
            onChange={(e) => set({ salePrice: e.target.value })} className="h-8 text-xs" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-violet-700">Agent Commission (৳)</Label>
          <Input type="number" min={0} placeholder="Optional"
            value={row.defaultAgentCommission}
            onChange={(e) => set({ defaultAgentCommission: e.target.value })} className="h-8 text-xs" />
        </div>
      </div>

      {/* Row subtotal */}
      {(buyTotal > 0 || sellTotal > 0) && (
        <div className="flex gap-4 text-[10px] text-muted-foreground bg-muted/30 rounded px-2 py-1 flex-wrap">
          <span>Buy: <strong className="text-foreground">{fmtCurrency(buyTotal)}</strong></span>
          <span>Sell: <strong className="text-foreground">{fmtCurrency(sellTotal)}</strong></span>
          {row.productType === "fiber" && derivedLength(row.meterStart, row.meterEnd) > 0 && Number(row.purchasePrice) > 0 && (
            <span className="text-blue-600 font-medium">
              ≈ <strong>{(Number(row.purchasePrice) / derivedLength(row.meterStart, row.meterEnd)).toFixed(2)} ৳/m</strong>
            </span>
          )}
          {sellTotal > 0 && row.productType !== "fiber" && (
            <span className={sellTotal - buyTotal >= 0 ? "text-emerald-600" : "text-red-500"}>
              Profit: <strong>{fmtCurrency(sellTotal - buyTotal)}</strong>
              {buyTotal > 0 && ` (${Math.round(((sellTotal - buyTotal) / buyTotal) * 100)}%)`}
            </span>
          )}
          {sellTotal > 0 && row.productType === "fiber" && Number(row.salePrice) > 0 && derivedLength(row.meterStart, row.meterEnd) > 0 && (
            <span className="text-purple-600 font-medium">
              Sell: <strong>{(Number(row.salePrice) / derivedLength(row.meterStart, row.meterEnd)).toFixed(2)} ৳/m</strong>
            </span>
          )}
        </div>
      )}

      {/* Serial/MAC toggle — equipment only */}
      {row.productType !== "fiber" && (
      <div className="flex items-center gap-2">
        <Checkbox id={`has-serial-${index}`} checked={row.hasSerialMac}
          onCheckedChange={(v) => handleSerialToggle(!!v)} />
        <label htmlFor={`has-serial-${index}`} className="text-xs cursor-pointer select-none">
          Has Serial Number / MAC Address
        </label>
      </div>
      )}

      {/* Serial/MAC entries with duplicate highlighting */}
      {row.hasSerialMac && (
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {row.serialEntries.map((entry, i) => {
            const serialErr = getSerialError(entry.serial);
            const macErr = getMacError(entry.mac);
            return (
              <div key={i} className="space-y-1">
                {row.quantity > 1 && (
                  <div className="text-[10px] text-muted-foreground font-medium">Item {i + 1}</div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-0.5">
                    <Input
                      value={entry.serial}
                      onChange={(e) => updateSerial(i, "serial", e.target.value)}
                      placeholder="Serial No."
                      className={`h-7 text-xs font-mono ${serialErr ? "border-red-400 bg-red-50 focus-visible:ring-red-400" : ""}`}
                    />
                    {serialErr && (
                      <div className="flex items-center gap-1 text-[10px] text-red-600">
                        <AlertTriangle className="h-2.5 w-2.5 shrink-0" />{serialErr}
                      </div>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <Input
                      value={entry.mac}
                      onChange={(e) => updateSerial(i, "mac", e.target.value)}
                      placeholder="MAC Address"
                      className={`h-7 text-xs font-mono ${macErr ? "border-red-400 bg-red-50 focus-visible:ring-red-400" : ""}`}
                    />
                    {macErr && (
                      <div className="flex items-center gap-1 text-[10px] text-red-600">
                        <AlertTriangle className="h-2.5 w-2.5 shrink-0" />{macErr}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Notes */}
      <div className="space-y-1">
        <Label className="text-xs">Notes (optional)</Label>
        <Input value={row.notes} onChange={(e) => set({ notes: e.target.value })} className="h-8 text-xs" />
      </div>
    </div>
  );
}

// ─── Price Summary Panel ──────────────────────────────────────────────────────

function PriceSummary({ rows }: { rows: ProductRow[] }) {
  const totalItems = rows.reduce((s, r) => s + r.quantity, 0);
  const totalBuy = rows.reduce((s, r) => s + (Number(r.purchasePrice) || 0) * r.quantity, 0);
  const totalSell = rows.reduce((s, r) => s + (Number(r.salePrice) || 0) * r.quantity, 0);
  const profit = totalSell - totalBuy;
  const margin = totalBuy > 0 ? Math.round((profit / totalBuy) * 100) : 0;

  if (totalBuy === 0 && totalSell === 0) return null;

  return (
    <div className="grid grid-cols-4 gap-3 p-3 bg-muted/20 border rounded-lg">
      <div className="space-y-0.5">
        <div className="text-[10px] text-muted-foreground flex items-center gap-1">
          <Hash className="h-2.5 w-2.5" /> Total Items
        </div>
        <div className="text-sm font-bold">{totalItems}</div>
      </div>
      <div className="space-y-0.5">
        <div className="text-[10px] text-muted-foreground flex items-center gap-1">
          <ShoppingCart className="h-2.5 w-2.5" /> Total Buy
        </div>
        <div className="text-sm font-bold">{fmtCurrency(totalBuy)}</div>
      </div>
      <div className="space-y-0.5">
        <div className="text-[10px] text-muted-foreground flex items-center gap-1">
          <DollarSign className="h-2.5 w-2.5" /> Total Sell
        </div>
        <div className="text-sm font-bold">{fmtCurrency(totalSell)}</div>
      </div>
      <div className="space-y-0.5">
        <div className="text-[10px] text-muted-foreground flex items-center gap-1">
          <TrendingUp className="h-2.5 w-2.5" /> Profit
        </div>
        <div className={`text-sm font-bold ${profit >= 0 ? "text-emerald-600" : "text-red-500"}`}>
          {profit >= 0 ? "+" : ""}{fmtCurrency(profit)}
          {totalBuy > 0 && <span className="text-[10px] font-normal ml-1">({margin}%)</span>}
        </div>
      </div>
    </div>
  );
}

// ─── Fiber Drum Usage Editor ──────────────────────────────────────────────────

function FiberDrumEditor({ drums, onSaved }: {
  drums: any[];
  onSaved: () => void;
}) {
  const [inputs, setInputs] = useState<Record<number, string>>(() =>
    Object.fromEntries(drums.map((d) => [d.id, String(d.usedMeters ?? 0)]))
  );
  const [saving, setSaving] = useState<Record<number, boolean>>({});
  const { toast } = useToast();

  async function saveDrum(id: number) {
    const used = Number(inputs[id]);
    if (isNaN(used) || used < 0) { toast({ title: "Invalid value", variant: "destructive" }); return; }
    const drum = drums.find((d) => d.id === id)!;
    const total = Number(drum.lengthMeters ?? 0);
    if (used > total) { toast({ title: `Cannot exceed total length (${total} m)`, variant: "destructive" }); return; }

    setSaving((s) => ({ ...s, [id]: true }));
    try {
      const token = localStorage.getItem("isp_token");
      const res = await fetch(`/api/products/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ usedMeters: used }),
      });
      if (!res.ok) throw new Error("Failed to save");
      toast({ title: `Usage updated — ${used} m used, ${total - used} m remaining` });
      onSaved();
    } catch {
      toast({ title: "Failed to update usage", variant: "destructive" });
    } finally {
      setSaving((s) => ({ ...s, [id]: false }));
    }
  }

  return (
    <div className="border-t bg-blue-50/40 px-4 py-3 space-y-2">
      <div className="text-xs font-semibold text-blue-700 mb-2">Update Usage per Drum/Coil</div>
      {drums.map((drum, i) => {
        const total = Number(drum.lengthMeters ?? 0);
        const used = Number(inputs[drum.id] ?? 0);
        const remaining = total - used;
        const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0;
        return (
          <div key={drum.id} className="bg-white border rounded-lg px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted-foreground">Drum {i + 1}</span>
              <span className="text-muted-foreground">Total: <strong className="text-foreground">{total} m</strong></span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${pct >= 90 ? "bg-red-500" : pct >= 60 ? "bg-amber-500" : "bg-blue-500"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-muted-foreground shrink-0">Used (m):</label>
              <Input
                type="number" min={0} max={total} step={0.1}
                value={inputs[drum.id] ?? "0"}
                onChange={(e) => setInputs((v) => ({ ...v, [drum.id]: e.target.value }))}
                className="h-7 text-xs w-28"
              />
              <span className={`text-xs font-medium shrink-0 ${remaining < 0 ? "text-red-600" : remaining < total * 0.2 ? "text-amber-600" : "text-green-600"}`}>
                Remaining: {Math.max(0, total - used)} m
              </span>
              <button
                onClick={() => saveDrum(drum.id)}
                disabled={saving[drum.id]}
                className="ml-auto flex items-center gap-1 px-2 py-1 rounded text-xs bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving[drum.id] ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                Save
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Product Summary ─────────────────────────────────────────────────────────

type ProductSummaryItem = {
  name: string;
  brand: string | null;
  model: string | null;
  isFiber: boolean;
  total: number;
  totalMeters: number;
  usedMeters: number;
  in_stock: number;
  assigned: number;
  sold: number;
  damaged: number;
  drums: any[];
};

function useSummaryData(products: any[]) {
  return useMemo(() => {
    const map = new Map<string, ProductSummaryItem>();
    for (const p of products) {
      const key = [p.name, p.brand ?? "", p.model ?? ""].join("|").toLowerCase();
      const isFiber = p.unit === "meter" || p.category === "fiber";
      if (!map.has(key)) {
        map.set(key, { name: p.name, brand: p.brand ?? null, model: p.model ?? null, isFiber, total: 0, totalMeters: 0, usedMeters: 0, in_stock: 0, assigned: 0, sold: 0, damaged: 0, drums: [] });
      }
      const item = map.get(key)!;
      item.total++;
      if (isFiber) {
        item.totalMeters += Number(p.lengthMeters ?? 0);
        item.usedMeters += Number(p.usedMeters ?? 0);
        item.drums.push(p);
      }
      const st = (p.status ?? "in_stock") as "in_stock" | "assigned" | "sold" | "damaged";
      if (st === "in_stock" || st === "assigned" || st === "sold" || st === "damaged") item[st]++;
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [products]);
}

function EquipmentSummaryPanel({ products }: { products: any[] }) {
  const [open, setOpen] = useState(true);
  const summary = useSummaryData(products);
  const eqItems = summary.filter((s) => !s.isFiber);

  if (eqItems.length === 0) return null;

  const totalPcs = eqItems.reduce((s, i) => s + i.total, 0);

  return (
    <div className="border border-emerald-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-4 py-2.5 bg-emerald-50/60 hover:bg-emerald-100/50 transition-colors text-left"
      >
        {open
          ? <ChevronDown className="h-4 w-4 text-emerald-600 shrink-0" />
          : <ChevronRight className="h-4 w-4 text-emerald-600 shrink-0" />}
        <BarChart2 className="h-4 w-4 text-emerald-600 shrink-0" />
        <span className="font-semibold text-sm text-emerald-800">Product Summary</span>
        <span className="text-xs text-emerald-600 ml-1">— {eqItems.length} types · {totalPcs} pcs</span>
      </button>

      {open && (
        <div className="overflow-x-auto max-h-[280px] overflow-y-auto scrollbar-thin">
          <table className="w-full text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="border-t border-b bg-emerald-50 text-emerald-800">
                <th className="text-left px-4 py-2 font-medium">Equipment</th>
                <th className="text-center px-3 py-2 font-medium">Total (pcs)</th>
                <th className="text-center px-3 py-2 font-medium">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />In Stock
                  </span>
                </th>
                <th className="text-center px-3 py-2 font-medium">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />Assigned
                  </span>
                </th>
                <th className="text-center px-3 py-2 font-medium">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />Sold
                  </span>
                </th>
                <th className="text-center px-3 py-2 font-medium">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />Damaged
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {eqItems.map((item, i) => (
                <tr key={i} className="border-b last:border-0 hover:bg-emerald-50/30">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-emerald-900">{item.name}</div>
                    {(item.brand || item.model) && (
                      <div className="text-emerald-600/70 text-[10px]">{[item.brand, item.model].filter(Boolean).join(" · ")}</div>
                    )}
                  </td>
                  <td className="px-3 py-2 text-center font-bold text-emerald-800">{item.total}</td>
                  <td className="px-3 py-2 text-center">
                    {item.in_stock > 0
                      ? <span className="inline-flex items-center justify-center min-w-[2rem] font-bold text-green-700 bg-green-100 rounded-full px-2 py-0.5">{item.in_stock}</span>
                      : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-3 py-2 text-center">
                    {item.assigned > 0
                      ? <span className="inline-flex items-center justify-center min-w-[2rem] font-bold text-blue-700 bg-blue-100 rounded-full px-2 py-0.5">{item.assigned}</span>
                      : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-3 py-2 text-center">
                    {item.sold > 0
                      ? <span className="inline-flex items-center justify-center min-w-[2rem] font-bold text-amber-700 bg-amber-100 rounded-full px-2 py-0.5">{item.sold}</span>
                      : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-3 py-2 text-center">
                    {item.damaged > 0
                      ? <span className="inline-flex items-center justify-center min-w-[2rem] font-bold text-red-700 bg-red-100 rounded-full px-2 py-0.5">{item.damaged}</span>
                      : <span className="text-muted-foreground">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function FiberSummaryPanel({ products, onRefresh }: { products: any[]; onRefresh: () => void }) {
  const [open, setOpen] = useState(true);
  const [expandedFiber, setExpandedFiber] = useState<string | null>(null);
  const summary = useSummaryData(products);
  const fiberItems = summary.filter((s) => s.isFiber);

  if (fiberItems.length === 0) return null;

  const totalMeters = fiberItems.reduce((s, i) => s + i.totalMeters, 0);
  const usedMeters = fiberItems.reduce((s, i) => s + i.usedMeters, 0);
  const remainingMeters = totalMeters - usedMeters;

  return (
    <div className="border rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-4 py-2.5 bg-blue-50/60 hover:bg-blue-100/50 transition-colors text-left"
      >
        {open ? <ChevronDown className="h-4 w-4 text-blue-600 shrink-0" /> : <ChevronRight className="h-4 w-4 text-blue-600 shrink-0" />}
        <span className="text-base shrink-0">🪡</span>
        <span className="font-semibold text-sm text-blue-800">Fiber Summary</span>
        <span className="text-xs text-blue-600 ml-1">— {fiberItems.length} types · {totalMeters} m total · <span className="text-green-700 font-medium">{remainingMeters} m remaining</span></span>
      </button>

      {open && (
        <div className="max-h-[320px] overflow-y-auto scrollbar-thin">
          {fiberItems.map((item, i) => {
            const key = [item.name, item.brand ?? "", item.model ?? ""].join("|").toLowerCase();
            const remaining = item.totalMeters - item.usedMeters;
            const pct = item.totalMeters > 0 ? Math.min(100, (item.usedMeters / item.totalMeters) * 100) : 0;
            const isExpanded = expandedFiber === key;
            return (
              <div key={i} className="border-t">
                <div className="px-4 py-3 hover:bg-muted/10">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm flex items-center gap-1.5">
                        {item.name}
                        <span className="text-[9px] bg-blue-100 text-blue-700 border border-blue-200 rounded px-1 font-medium">FIBER</span>
                        <span className="text-[10px] text-muted-foreground">({item.total} drum{item.total !== 1 ? "s" : ""})</span>
                      </div>
                      {(item.brand || item.model) && <div className="text-muted-foreground text-[10px]">{[item.brand, item.model].filter(Boolean).join(" · ")}</div>}
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center gap-3 text-xs">
                          <span className="text-muted-foreground">Total: <strong className="text-foreground">{item.totalMeters} m</strong></span>
                          <span className="text-orange-600">Used: <strong>{item.usedMeters} m</strong></span>
                          <span className={remaining <= 0 ? "text-red-600 font-bold" : remaining < item.totalMeters * 0.2 ? "text-amber-600 font-semibold" : "text-green-600 font-semibold"}>
                            Remaining: {Math.max(0, remaining)} m
                          </span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden w-full max-w-xs">
                          <div
                            className={`h-full rounded-full transition-all ${pct >= 90 ? "bg-red-500" : pct >= 60 ? "bg-amber-500" : "bg-blue-500"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setExpandedFiber(isExpanded ? null : key)}
                      className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 border border-blue-200 rounded px-2 py-1 shrink-0 bg-blue-50 hover:bg-blue-100"
                    >
                      <Pencil className="h-3 w-3" />
                      {isExpanded ? "Close" : "Update Usage"}
                    </button>
                  </div>
                </div>
                {isExpanded && (
                  <FiberDrumEditor
                    drums={item.drums}
                    onSaved={() => { onRefresh(); setExpandedFiber(null); }}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Products() {
  const { user, can } = useAuth();
  const [, navigate] = useLocation();
  const { data: purchases, isLoading } = useListPurchases();
  const { data: existingProducts } = useListProducts();
  const { data: vendors } = useListVendors();
  const { data: allCats } = useListCategories({}, { query: { queryKey: getListCategoriesQueryKey() as any } });
  const createPurchase = useCreatePurchase();
  const deletePurchase = useDeletePurchase();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [dialog, setDialog] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

  // Form state
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [vendorId, setVendorId] = useState("none");
  const [entryNotes, setEntryNotes] = useState("");
  const [productRows, setProductRows] = useState<ProductRow[]>([makeProductRow()]);

  // Set when this purchase-entry dialog was opened from the Returns page to
  // process a collected item back into stock — see the effect below and
  // handleSave(). Once the purchase entry is saved, we close out the
  // originating assignment (mark it "returned", skip re-stocking the old
  // product row since this new purchase entry now represents that unit).
  const [returnIntake, setReturnIntake] = useState<ReturnIntake | null>(null);

  // Pick up a pending return handed off from the Returns page (sessionStorage
  // survives the client-side navigation) and open the purchase dialog
  // pre-filled with that item's details.
  useEffect(() => {
    const raw = sessionStorage.getItem(RETURN_INTAKE_KEY);
    if (!raw) return;
    sessionStorage.removeItem(RETURN_INTAKE_KEY);
    try {
      const intake: ReturnIntake = JSON.parse(raw);
      const p = intake.product;
      setInvoiceNumber("");
      setPurchaseDate(new Date().toISOString().slice(0, 10));
      setVendorId("none");
      setEntryNotes(`Return intake — ${intake.clientName} (${intake.clientPhone})`);
      setProductRows([{
        ...makeProductRow(),
        name: p.name, brand: p.brand ?? "", model: p.model ?? "",
        productType: p.category,
        categoryId: p.categoryId != null ? String(p.categoryId) : "",
        subCategoryId: p.subCategoryId != null ? String(p.subCategoryId) : "",
        condition: "used",
        hasSerialMac: !!(p.serialNumber || p.macAddress),
        quantity: 1,
        serialEntries: [{ serial: p.serialNumber ?? "", mac: p.macAddress ?? "" }],
        notes: `Returned by client ${intake.clientName} (${intake.clientPhone}) — ${intake.saleType === "free" ? "was given free" : "was a paid item"}, collected after deactivation.`,
      }]);
      setReturnIntake(intake);
      setDialog(true);
    } catch {
      // malformed payload — ignore, dialog just won't auto-open
    }
  }, []);

  const canAdd = can("inventory", "add");
  const canEdit = can("inventory", "edit");
  const canDelete = can("inventory", "delete");
  const cats = allCats ?? [];

  // Build DB sets for duplicate checking
  const dbSerials = useMemo(() => {
    const s = new Set<string>();
    (existingProducts ?? []).forEach((p) => { if (p.serialNumber) s.add(p.serialNumber.trim()); });
    return s;
  }, [existingProducts]);

  const dbMACs = useMemo(() => {
    const s = new Set<string>();
    (existingProducts ?? []).forEach((p) => { if (p.macAddress) s.add(p.macAddress.trim()); });
    return s;
  }, [existingProducts]);

  // Compute form-level duplicates in real-time
  const { dupSerials, dupMACs } = useMemo(() => computeFormDuplicates(productRows), [productRows]);

  // Check if any duplicates exist (block save)
  const hasDuplicates = useMemo(() => {
    if (dupSerials.size > 0 || dupMACs.size > 0) return true;
    for (const row of productRows) {
      if (!row.hasSerialMac) continue;
      for (const se of row.serialEntries) {
        if (se.serial.trim() && dbSerials.has(se.serial.trim())) return true;
        if (se.mac.trim() && dbMACs.has(se.mac.trim())) return true;
      }
    }
    return false;
  }, [productRows, dupSerials, dupMACs, dbSerials, dbMACs]);

  function invalidate() {
    qc.invalidateQueries({ queryKey: getListPurchasesQueryKey() });
    qc.invalidateQueries({ queryKey: getListProductsQueryKey() });
  }

  function openDialog() {
    setInvoiceNumber(""); setPurchaseDate(new Date().toISOString().slice(0, 10));
    setVendorId("none"); setEntryNotes(""); setProductRows([makeProductRow()]);
    setReturnIntake(null);
    setDialog(true);
  }

  function addProductRow() { setProductRows((r) => [makeProductRow(), ...r]); }
  function removeProductRow(i: number) { setProductRows((r) => r.filter((_, idx) => idx !== i)); }
  function updateProductRow(i: number, row: ProductRow) {
    setProductRows((r) => r.map((x, idx) => (idx === i ? row : x)));
  }

  async function handleSave() {
    for (const row of productRows) {
      if (!row.name) { toast({ title: "Product name is required for all rows", variant: "destructive" }); return; }
    }

    if (hasDuplicates) {
      toast({ title: "Duplicate serial/MAC detected — fix highlighted fields", variant: "destructive" });
      return;
    }

    const items: any[] = [];
    for (const row of productRows) {
      const selectedCat = cats.find((c) => String(c.id) === row.categoryId);
      const selectedSub = cats.find((c) => String(c.id) === row.subCategoryId);
      const subCategoryText = selectedSub?.name ?? selectedCat?.name ?? row.productType;

      if (row.productType === "fiber") {
        // Fiber: single row with meter unit and start/end meter range
        const dl = derivedLength(row.meterStart, row.meterEnd);
        items.push({
          name: row.name, brand: row.brand || null, model: row.model || null,
          category: row.productType, subCategory: subCategoryText,
          categoryId: row.categoryId ? Number(row.categoryId) : null,
          subCategoryId: row.subCategoryId ? Number(row.subCategoryId) : null,
          condition: row.condition,
          serialNumber: null, macAddress: null,
          purchasePrice: Number(row.purchasePrice) || 0,
          salePrice: Number(row.salePrice) || 0,
          defaultAgentCommission: row.defaultAgentCommission !== "" ? Number(row.defaultAgentCommission) : null,
          unit: "meter",
          meterStart: row.meterStart !== "" ? Number(row.meterStart) : null,
          meterEnd: row.meterEnd !== "" ? Number(row.meterEnd) : null,
          lengthMeters: dl > 0 ? dl : null,
          notes: row.notes || null,
        });
      } else if (row.hasSerialMac && row.quantity > 1) {
        for (const se of row.serialEntries) {
          items.push({
            name: row.name, brand: row.brand || null, model: row.model || null,
            category: row.productType, subCategory: subCategoryText,
            categoryId: row.categoryId ? Number(row.categoryId) : null,
            subCategoryId: row.subCategoryId ? Number(row.subCategoryId) : null,
            condition: row.condition,
            serialNumber: se.serial || null, macAddress: se.mac || null,
            purchasePrice: Number(row.purchasePrice) || 0,
            salePrice: Number(row.salePrice) || 0,
            defaultAgentCommission: row.defaultAgentCommission !== "" ? Number(row.defaultAgentCommission) : null,
            unit: "pcs", notes: row.notes || null,
          });
        }
      } else if (!row.hasSerialMac && row.quantity > 1) {
        for (let i = 0; i < row.quantity; i++) {
          items.push({
            name: row.name, brand: row.brand || null, model: row.model || null,
            category: row.productType, subCategory: subCategoryText,
            categoryId: row.categoryId ? Number(row.categoryId) : null,
            subCategoryId: row.subCategoryId ? Number(row.subCategoryId) : null,
            condition: row.condition, serialNumber: null, macAddress: null,
            purchasePrice: Number(row.purchasePrice) || 0,
            salePrice: Number(row.salePrice) || 0,
            defaultAgentCommission: row.defaultAgentCommission !== "" ? Number(row.defaultAgentCommission) : null,
            unit: "pcs", notes: row.notes || null,
          });
        }
      } else {
        const se = row.serialEntries[0];
        items.push({
          name: row.name, brand: row.brand || null, model: row.model || null,
          category: row.productType, subCategory: subCategoryText,
          categoryId: row.categoryId ? Number(row.categoryId) : null,
          subCategoryId: row.subCategoryId ? Number(row.subCategoryId) : null,
          condition: row.condition,
          serialNumber: row.hasSerialMac ? (se.serial || null) : null,
          macAddress: row.hasSerialMac ? (se.mac || null) : null,
          purchasePrice: Number(row.purchasePrice) || 0,
          salePrice: Number(row.salePrice) || 0,
          defaultAgentCommission: row.defaultAgentCommission !== "" ? Number(row.defaultAgentCommission) : null,
          unit: "pcs", notes: row.notes || null,
        });
      }
    }

    try {
      await createPurchase.mutateAsync({
        data: {
          invoiceNumber: invoiceNumber || null,
          purchaseDate,
          vendorId: vendorId && vendorId !== "none" ? Number(vendorId) : null,
          notes: entryNotes || null,
          items,
        },
      });

      if (returnIntake) {
        try {
          await authFetchJson(`/api/assignments/${returnIntake.assignmentId}`, {
            method: "PATCH",
            body: JSON.stringify({ status: "returned", restock: false }),
          });
          qc.invalidateQueries({ queryKey: ["assignments-returns-pending"] });
          qc.invalidateQueries({ queryKey: ["listAssignments"] });
          toast({ title: "Return completed", description: `${returnIntake.product.name} re-entered as used stock; assignment closed.` });
        } catch (e: any) {
          toast({ title: "Product added, but closing the assignment failed", description: e?.message ?? "Please mark it returned manually.", variant: "destructive" });
        }
        setReturnIntake(null);
      } else {
        toast({ title: `Purchase recorded — ${items.length} product${items.length > 1 ? "s" : ""} added` });
      }

      invalidate(); setDialog(false);
    } catch (e: any) {
      toast({ title: e?.data?.error || "Error saving purchase", variant: "destructive" });
    }
  }

  async function handleDeleteEntry() {
    if (!deleteId) return;
    try {
      await deletePurchase.mutateAsync({ id: deleteId });
      toast({ title: "Purchase entry deleted" });
      invalidate(); setDeleteId(null);
    } catch { toast({ title: "Error deleting entry", variant: "destructive" }); }
  }

  const filtered = (purchases ?? [])
    .filter((e) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        (e.invoiceNumber ?? "").toLowerCase().includes(q) ||
        (e.vendor?.name ?? "").toLowerCase().includes(q) ||
        (e.addedBy?.name ?? "").toLowerCase().includes(q) ||
        e.products.some(
          (p) =>
            (p.name ?? "").toLowerCase().includes(q) ||
            (p.brand ?? "").toLowerCase().includes(q) ||
            (p.model ?? "").toLowerCase().includes(q) ||
            (p.serialNumber ?? "").toLowerCase().includes(q) ||
            (p.macAddress ?? "").toLowerCase().includes(q)
        )
      );
    })
    .sort((a, b) => sortOrder === "desc" ? b.id - a.id : a.id - b.id);

  const totalProducts = (purchases ?? []).reduce((s, e) => s + e.products.length, 0);
  const totalPurchasesValue = (purchases ?? []).reduce(
    (s, e) => s + e.products.reduce((ps, p) => ps + (p.purchasePrice ?? 0), 0), 0
  );
  const totalSaleValue = (purchases ?? []).reduce(
    (s, e) => s + e.products.reduce((ps, p) => ps + (p.salePrice ?? 0), 0), 0
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Box className="h-6 w-6 text-primary" />Products</h1>
          <p className="text-muted-foreground text-sm">
            {(purchases ?? []).length} entries · {totalProducts} products ·
            Buy {fmtCurrency(totalPurchasesValue)} · Sell {fmtCurrency(totalSaleValue)} ·
            <span className={totalSaleValue - totalPurchasesValue >= 0 ? "text-emerald-600" : "text-red-500"}>
              {" "}Profit {fmtCurrency(totalSaleValue - totalPurchasesValue)}
            </span>
          </p>
        </div>
        {canAdd && (
          <Button onClick={openDialog}>
            <Plus className="h-4 w-4 mr-2" /> New Purchase
          </Button>
        )}
      </div>

      {/* Search + Sort */}
      <div className="flex items-center gap-2">
        <div className="relative w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by invoice, vendor, product, serial..." className="pl-9"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs whitespace-nowrap"
          onClick={() => setSortOrder((o) => o === "desc" ? "asc" : "desc")}
          title={sortOrder === "desc" ? "Newest first (click for oldest first)" : "Oldest first (click for newest first)"}
        >
          {sortOrder === "desc"
            ? <><ArrowDown className="h-3.5 w-3.5" /> Newest First</>
            : <><ArrowUp className="h-3.5 w-3.5" /> Oldest First</>}
        </Button>
      </div>

      {/* Summary panels — side by side */}
      {existingProducts && existingProducts.length > 0 && (
        <div className="flex gap-4 items-start">
          <div className="flex-[3] min-w-0">
            <EquipmentSummaryPanel products={existingProducts} />
          </div>
          <div className="flex-[2] min-w-0">
            <FiberSummaryPanel
              products={existingProducts}
              onRefresh={() => qc.invalidateQueries({ queryKey: ["/api/products"] })}
            />
          </div>
        </div>
      )}

      {/* Purchase entries list */}
      <div className="space-y-2">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground border rounded-lg">
            <Layers className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p>{search ? "No entries match your search" : "No purchase entries yet"}</p>
            {!search && canAdd && (
              <Button variant="outline" className="mt-3" onClick={openDialog}>
                <Plus className="h-4 w-4 mr-2" /> Add First Purchase
              </Button>
            )}
          </div>
        ) : (
          filtered.map((entry) => (
            <PurchaseRow key={entry.id} entry={entry} cats={cats} vendors={vendors ?? []} canEdit={canEdit} canDelete={canDelete} onDeleteEntry={setDeleteId} onEditSaved={() => qc.invalidateQueries()} />
          ))
        )}
      </div>

      {/* ── Add Purchase Dialog ── */}
      <Dialog open={dialog} onOpenChange={(open) => !open && setDialog(false)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{returnIntake ? "Return to Stock" : "New Purchase Entry"}</DialogTitle>
          </DialogHeader>

          {returnIntake && (
            <div className="flex items-center gap-2 text-xs bg-amber-50 text-amber-800 border border-amber-200 rounded-lg px-3 py-2">
              <User className="h-3.5 w-3.5 shrink-0" />
              Collected back from <span className="font-semibold">{returnIntake.clientName}</span> ({returnIntake.clientPhone}) — review and save to add it back to inventory as used.
            </div>
          )}

          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">

            {/* Invoice header */}
            <div className="grid grid-cols-3 gap-3 p-3 bg-muted/30 rounded-lg">
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1"><FileText className="h-3 w-3" /> Invoice Number</Label>
                <div className="flex gap-1">
                  <Input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="INV-001 (optional)" className="h-8 text-xs" />
                  <button
                    type="button"
                    onClick={() => setInvoiceNumber(generateNextInvoiceNumber(purchases ?? []))}
                    className="h-8 px-2 rounded border border-input bg-background hover:bg-violet-50 hover:border-violet-400 hover:text-violet-700 text-muted-foreground transition-colors shrink-0"
                    title="Auto-generate next invoice number"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1"><CalendarDays className="h-3 w-3" /> Purchase Date *</Label>
                <Input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1"><Building2 className="h-3 w-3" /> Vendor</Label>
                <Select value={vendorId} onValueChange={setVendorId}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {(vendors ?? []).map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Duplicate warning banner */}
            {hasDuplicates && (
              <div className="flex items-center gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Duplicate serial or MAC address detected — fix the highlighted fields before saving.
              </div>
            )}

            {/* Product rows */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Products</Label>
                <Button type="button" variant="outline" size="sm" onClick={addProductRow}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Product
                </Button>
              </div>

              {productRows.map((row, i) => (
                <ProductRowEditor
                  key={i} row={row} index={i} cats={cats}
                  onChange={(r) => updateProductRow(i, r)}
                  onRemove={() => removeProductRow(i)}
                  isOnly={productRows.length === 1}
                  dupSerials={dupSerials} dupMACs={dupMACs}
                  dbSerials={dbSerials} dbMACs={dbMACs}
                />
              ))}
            </div>

            {/* Entry notes */}
            <div className="space-y-1">
              <Label className="text-xs">Purchase Notes (optional)</Label>
              <Textarea value={entryNotes} onChange={(e) => setEntryNotes(e.target.value)}
                rows={2} placeholder="e.g. Received from warehouse, all items checked..." />
            </div>
          </div>

          {/* Price Summary — always visible above footer */}
          <PriceSummary rows={productRows} />

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createPurchase.isPending || hasDuplicates}
              title={hasDuplicates ? "Fix duplicate serial/MAC first" : undefined}>
              {createPurchase.isPending
                ? "Saving..."
                : `Save Purchase (${productRows.reduce((s, r) => s + r.quantity, 0)} products)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Purchase Entry?</AlertDialogTitle>
            <AlertDialogDescription>
              The purchase entry will be deleted. Products in inventory will remain.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteEntry}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
