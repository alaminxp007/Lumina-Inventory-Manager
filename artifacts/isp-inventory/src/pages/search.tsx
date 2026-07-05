import { useLocation } from "wouter";
import { useGlobalSearch } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, Users, UserCheck, Search } from "lucide-react";
import { Link } from "wouter";

const STATUS_COLORS: Record<string, string> = {
  in_stock: "bg-green-100 text-green-800",
  assigned: "bg-blue-100 text-blue-800",
  sold: "bg-amber-100 text-amber-800",
  damaged: "bg-red-100 text-red-800",
};

function getQuery(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("q") ?? "";
}

export default function SearchPage() {
  const q = getQuery();
  const { data: results, isLoading } = useGlobalSearch(
    { q },
    { query: { enabled: q.length > 0, queryKey: ["globalSearch", q] as any } }
  );

  const total = (results?.products?.length ?? 0) + (results?.clients?.length ?? 0) + (results?.employees?.length ?? 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Search className="h-5 w-5" /> Search Results
        </h1>
        {q && !isLoading && (
          <p className="text-muted-foreground text-sm mt-1">
            {total} result{total !== 1 ? "s" : ""} for <span className="font-medium text-foreground">"{q}"</span>
          </p>
        )}
        {!q && <p className="text-muted-foreground text-sm mt-1">Use the search bar in the header to search across all records.</p>}
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      )}

      {!isLoading && q && total === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <Search className="h-10 w-10 mx-auto mb-3 opacity-20" />
          <p className="font-medium">No results found</p>
          <p className="text-sm">Try a different search term or check spelling.</p>
        </div>
      )}

      {/* Products */}
      {(results?.products?.length ?? 0) > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <Package className="h-4 w-4" /> Products ({results!.products.length})
          </h2>
          <div className="bg-card border rounded-lg overflow-hidden">
            {results!.products.map((p) => (
              <div key={p.id} className="flex items-center justify-between px-4 py-3 border-b last:border-0 hover:bg-muted/20">
                <div>
                  <div className="font-medium">{p.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {p.subCategory} &bull; {p.serialNumber && `SN: ${p.serialNumber}`} {p.macAddress && `MAC: ${p.macAddress}`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs capitalize">{p.category}</Badge>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[p.status] ?? ""}`}>
                    {p.status.replace("_", " ")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Clients */}
      {(results?.clients?.length ?? 0) > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <Users className="h-4 w-4" /> Clients ({results!.clients.length})
          </h2>
          <div className="bg-card border rounded-lg overflow-hidden">
            {results!.clients.map((c) => (
              <Link key={c.id} href={`/clients/${c.id}`}>
                <div className="flex items-center justify-between px-4 py-3 border-b last:border-0 hover:bg-muted/20 cursor-pointer">
                  <div>
                    <div className="font-medium flex items-center gap-2">
                      {c.name}
                      {(c as any).pppoeId && (
                        <span className="font-mono text-xs font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded">{(c as any).pppoeId}</span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">{c.connectionId} &bull; {c.phone}</div>
                  </div>
                  <Badge variant={c.status === "active" ? "default" : "secondary"} className="text-xs">{c.status}</Badge>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Employees */}
      {(results?.employees?.length ?? 0) > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <UserCheck className="h-4 w-4" /> Employees ({results!.employees.length})
          </h2>
          <div className="bg-card border rounded-lg overflow-hidden">
            {results!.employees.map((e) => (
              <div key={e.id} className="flex items-center justify-between px-4 py-3 border-b last:border-0 hover:bg-muted/20">
                <div>
                  <div className="font-medium">{e.name}</div>
                  <div className="text-xs text-muted-foreground">{e.email} &bull; {e.phone}</div>
                </div>
                <Badge variant="outline" className="text-xs capitalize">{e.role.replace("_", " ")}</Badge>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
