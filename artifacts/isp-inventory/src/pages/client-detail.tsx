import { useRoute, Link } from "wouter";
import { useGetClient } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Building2, User, Package } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  in_stock: "bg-green-100 text-green-800",
  assigned: "bg-blue-100 text-blue-800",
  sold: "bg-amber-100 text-amber-800",
  damaged: "bg-red-100 text-red-800",
};

export default function ClientDetail() {
  const [, params] = useRoute("/clients/:id");
  const id = Number(params?.id);
  const { data: client, isLoading } = useGetClient(id, { query: { enabled: !!id, queryKey: ["getClient", id] as any } });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!client) return <div className="text-center py-12 text-muted-foreground">Client not found.</div>;

  const assignments = (client as any).assignments ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Link href="/clients">
          <Button variant="ghost" size="sm" className="gap-1"><ArrowLeft className="h-4 w-4" /> Clients</Button>
        </Link>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          {client.isCompany ? <Building2 className="h-6 w-6 text-muted-foreground" /> : <User className="h-6 w-6 text-muted-foreground" />}
          {client.name}
        </h1>
        {(client as any).pppoeId && (
          <span className="font-mono text-sm font-semibold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded">
            {(client as any).pppoeId}
          </span>
        )}
        <Badge variant={client.status === "active" ? "default" : "secondary"}>{client.status}</Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-card border rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-semibold">Client Information</h2>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {(client as any).pppoeId && <>
              <span className="text-muted-foreground">PPPoE ID</span>
              <span className="font-mono font-semibold text-primary">{(client as any).pppoeId}</span>
            </>}
            {(client as any).package && <>
              <span className="text-muted-foreground">Package</span>
              <span>{(client as any).package}</span>
            </>}
            {(client as any).monthlyBill != null && <>
              <span className="text-muted-foreground">Monthly Bill</span>
              <span>৳{(client as any).monthlyBill}</span>
            </>}
            <span className="text-muted-foreground">Connection ID</span>
            <span className="font-mono text-xs">{client.connectionId}</span>
            {(client as any).clientCode && <>
              <span className="text-muted-foreground">Client Code</span>
              <span className="font-mono text-xs">{(client as any).clientCode}</span>
            </>}
            <span className="text-muted-foreground">Phone</span>
            <span>{client.phone}</span>
            {(client as any).email && <>
              <span className="text-muted-foreground">Email</span>
              <span>{(client as any).email}</span>
            </>}
            <span className="text-muted-foreground">Address</span>
            <span>{client.address}</span>
            {(client as any).latitude && (client as any).longitude && <>
              <span className="text-muted-foreground">GPS</span>
              <a
                href={`https://maps.google.com/maps?q=${(client as any).latitude},${(client as any).longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline text-xs font-mono"
              >
                {(client as any).latitude}, {(client as any).longitude} ↗
              </a>
            </>}
            {(() => {
              const c = client as any;
              // Structured hierarchy (company clients) takes priority; fall back to
              // the legacy free-text fields (individual clients).
              const structured = [c.district, c.thana, c.locationZone, c.locationSubZone, c.tjBoxLocation]
                .filter(Boolean)
                .map((l: any) => l.name);
              const legacy = [c.zone, c.subZone, c.tjBox].filter(Boolean);
              const parts = structured.length > 0 ? structured : legacy;
              return parts.length > 0 ? (
                <>
                  <span className="text-muted-foreground">Location</span>
                  <span>{parts.join(" › ")}</span>
                </>
              ) : null;
            })()}
            <span className="text-muted-foreground">Type</span>
            <span>{client.isCompany ? "Company" : "Individual"}</span>
            <span className="text-muted-foreground">Member Since</span>
            <span>{new Date(client.createdAt).toLocaleDateString()}</span>
          </div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <h2 className="text-sm font-semibold mb-3">Assignment Summary</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="text-center p-3 bg-muted/30 rounded-lg">
              <p className="text-2xl font-bold">{assignments.length}</p>
              <p className="text-xs text-muted-foreground">Total Assigned</p>
            </div>
            <div className="text-center p-3 bg-muted/30 rounded-lg">
              <p className="text-2xl font-bold">{assignments.filter((a: any) => a.status === "active").length}</p>
              <p className="text-xs text-muted-foreground">Currently Active</p>
            </div>
            <div className="text-center p-3 bg-muted/30 rounded-lg">
              <p className="text-2xl font-bold">{assignments.filter((a: any) => a.saleType === "paid").length}</p>
              <p className="text-xs text-muted-foreground">Paid</p>
            </div>
            <div className="text-center p-3 bg-muted/30 rounded-lg">
              <p className="text-2xl font-bold">{assignments.filter((a: any) => a.saleType === "free").length}</p>
              <p className="text-xs text-muted-foreground">Free</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-card border rounded-lg">
        <div className="px-4 py-3 border-b">
          <h2 className="text-sm font-semibold">Assigned Products ({assignments.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-muted-foreground text-xs bg-muted/30">
                <th className="text-left px-4 py-2 font-medium">Product</th>
                <th className="text-left px-4 py-2 font-medium">Serial</th>
                <th className="text-left px-4 py-2 font-medium">Assigned By</th>
                <th className="text-left px-4 py-2 font-medium">Sale Type</th>
                <th className="text-left px-4 py-2 font-medium">Install Date</th>
                <th className="text-left px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {assignments.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-muted-foreground">
                  <Package className="h-6 w-6 mx-auto mb-1 opacity-30" />No products assigned
                </td></tr>
              ) : (
                assignments.map((a: any) => (
                  <tr key={a.id} className="border-b last:border-0 hover:bg-muted/20">
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{a.product?.name ?? "-"}</div>
                      <div className="text-xs text-muted-foreground">{a.product?.subCategory}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">{a.product?.serialNumber ?? "—"}</td>
                    <td className="px-4 py-2.5">{a.employee?.name ?? "-"}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={a.saleType === "paid" ? "default" : "secondary"} className="text-xs">{a.saleType}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{a.installDate}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={a.status === "active" ? "outline" : "secondary"} className="text-xs">{a.status}</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
