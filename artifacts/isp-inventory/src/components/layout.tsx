import { ReactNode, useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import {
  Activity,
  Box,
  Users,
  Building2,
  Link2,
  Search,
  LogOut,
  Menu,
  ChevronDown,
  ChevronRight,
  Layers,
  Settings,
  HardDrive,
  SlidersHorizontal,
  UserCircle,
  Wallet,
  Handshake,
  BarChart2,
  ShieldCheck,
  MapPin,
  Route,
  Package,
  Receipt,
  PackageX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

const PRODUCT_NAV = [
  { href: "/dashboard",   label: "Dashboard",   icon: Activity,   module: "dashboard" },
  { href: "/reports",     label: "Reports",     icon: BarChart2,  module: "reports" },
  { href: "/products",    label: "Inventory",   icon: Box,        module: "inventory" },
  { href: "/assignments", label: "Assignments", icon: Link2,      module: "assignments" },
  { href: "/payments",    label: "Payments",    icon: Wallet,     module: "payments" },
  { href: "/agents",      label: "Agents",      icon: Handshake,  module: "agents" },
];

const CLIENT_NAV = [
  { href: "/clients",     label: "Clients",     icon: Users,      module: "clients" },
  { href: "/bills",       label: "Bills",       icon: Receipt,    module: "payments" },
  { href: "/cash-collection", label: "Cash Routes", icon: Route, module: "clients" },
  { href: "/returns",     label: "Returns",     icon: PackageX,   module: "assignments" },
];

const MAIN_NAV = [...PRODUCT_NAV, ...CLIENT_NAV];

const SETTINGS_NAV = [
  { href: "/settings/general",   label: "General",    icon: SlidersHorizontal, module: "general" },
  { href: "/settings/packages",  label: "Packages",   icon: Package,           module: "general" },
  { href: "/vendors",            label: "Vendors",    icon: Building2,         module: "vendors" },
  { href: "/categories",         label: "Categories", icon: Layers,            module: "categories" },
  { href: "/settings/locations", label: "Locations",  icon: MapPin,            module: "general" },
  { href: "/employees",          label: "Team",       icon: HardDrive,         module: "team" },
  { href: "/settings/roles",     label: "Roles",      icon: ShieldCheck,       module: "roles" },
];

const SETTINGS_ROUTES = SETTINGS_NAV.map((i) => i.href);

function NavLinks({ onClick }: { onClick?: () => void }) {
  const [location] = useLocation();
  const { can } = useAuth();

  const visibleProductNav = PRODUCT_NAV.filter((item) => can(item.module, "view"));
  const visibleClientNav  = CLIENT_NAV.filter((item) => can(item.module, "view"));
  const visibleMainNav = MAIN_NAV.filter((item) => can(item.module, "view"));
  const visibleSettingsNav = SETTINGS_NAV.filter((item) => can(item.module, "view"));

  const isSettingsActive = SETTINGS_ROUTES.some((r) => location.startsWith(r));
  const [settingsOpen, setSettingsOpen] = useState(isSettingsActive);

  return (
    <>
      {/* Product & Inventory group */}
      {visibleProductNav.map((item) => {
        const Icon = item.icon;
        const isActive = location.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} onClick={onClick}>
            <div className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
              isActive
                ? "bg-primary text-primary-foreground font-medium"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}>
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </div>
          </Link>
        );
      })}

      {/* Divider */}
      {visibleProductNav.length > 0 && visibleClientNav.length > 0 && (
        <div className="my-2 px-3">
          <div className="flex items-center gap-2">
            <div className="h-px flex-1 bg-border" />
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50">Clients & Billing</span>
            <div className="h-px flex-1 bg-border" />
          </div>
        </div>
      )}

      {/* Client & Collection group */}
      {visibleClientNav.map((item) => {
        const Icon = item.icon;
        const isActive = location.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} onClick={onClick}>
            <div className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
              isActive
                ? "bg-primary text-primary-foreground font-medium"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}>
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </div>
          </Link>
        );
      })}

      {/* Settings group — hidden entirely if the user can't see any settings page */}
      {visibleSettingsNav.length > 0 && (
        <div className="pt-1">
          <button
            onClick={() => setSettingsOpen((v) => !v)}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
              isSettingsActive
                ? "text-primary font-medium bg-primary/5"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">Settings</span>
            {settingsOpen
              ? <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              : <ChevronRight className="h-3.5 w-3.5 opacity-60" />}
          </button>

          {settingsOpen && (
            <div className="mt-0.5 ml-3 pl-3 border-l border-border space-y-0.5">
              {visibleSettingsNav.map((item) => {
                const Icon = item.icon;
                const isActive = location.startsWith(item.href);
                return (
                  <Link key={item.href} href={item.href} onClick={onClick}>
                    <div className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm ${
                      isActive
                        ? "bg-primary text-primary-foreground font-medium"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}>
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
}

function useCompanyName() {
  const [name, setName] = useState(() => localStorage.getItem("company_name") || "Lumina");
  const [logoUrl, setLogoUrl] = useState(() => localStorage.getItem("logo_url") || "");

  function authFetch(url: string) {
    const token = localStorage.getItem("isp_token");
    return fetch(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  }

  useEffect(() => {
    authFetch("/api/settings")
      .then((r) => r.json())
      .then((d: { company_name?: string; logo_url?: string | null }) => {
        const n = d.company_name || "Lumina";
        const l = d.logo_url || "";
        setName(n);
        setLogoUrl(l);
        localStorage.setItem("company_name", n);
        localStorage.setItem("logo_url", l);
      })
      .catch(() => {});

    const handler = () => {
      authFetch("/api/settings")
        .then((r) => r.json())
        .then((d: { company_name?: string; logo_url?: string | null }) => {
          const n = d.company_name || "Lumina";
          const l = d.logo_url || "";
          setName(n);
          setLogoUrl(l);
          localStorage.setItem("company_name", n);
          localStorage.setItem("logo_url", l);
        })
        .catch(() => {});
    };
    window.addEventListener("app-settings-changed", handler);
    return () => window.removeEventListener("app-settings-changed", handler);
  }, []);

  return { name, logoUrl };
}

export function Layout({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { user, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const { name: companyName, logoUrl: companyLogo } = useCompanyName();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setLocation(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Sidebar — Desktop */}
      <aside className="hidden md:flex w-64 flex-col border-r bg-card">
        <div className={`${companyLogo ? "h-24 flex-col justify-center gap-1.5" : "h-16 flex-row gap-2"} flex items-center px-6 border-b border-border`}>
          {companyLogo
            ? <>
                <img src={companyLogo} alt="logo" className="h-12 w-auto max-w-[140px] rounded-lg object-contain" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                <span className="font-bold text-base tracking-tight leading-tight text-center">{companyName}</span>
              </>
            : <>
                <Activity className="h-5 w-5 text-primary shrink-0" />
                <span className="font-bold text-lg tracking-tight">{companyName}</span>
              </>}
        </div>
        <div className="flex-1 overflow-auto py-4 px-3 space-y-1">
          <NavLinks />
        </div>
        <div className="p-4 border-t">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium truncate">{user?.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.role}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-16 flex items-center justify-between px-4 md:px-6 border-b bg-card">
          <div className="flex items-center gap-4">
            {/* Mobile menu */}
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <div className={`${companyLogo ? "h-24 flex-col justify-center gap-1.5" : "h-16 flex-row gap-2"} flex items-center px-6 border-b`}>
                  {companyLogo
                    ? <>
                        <img src={companyLogo} alt="logo" className="h-12 w-auto max-w-[140px] rounded-lg object-contain" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                        <span className="font-bold text-base tracking-tight leading-tight text-center">{companyName}</span>
                      </>
                    : <>
                        <Activity className="h-5 w-5 text-primary shrink-0" />
                        <span className="font-bold text-lg tracking-tight">{companyName}</span>
                      </>}
                </div>
                <div className="py-4 px-3 space-y-1">
                  <NavLinks />
                </div>
              </SheetContent>
            </Sheet>

            <form onSubmit={handleSearch} className="hidden sm:flex relative w-96">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search products, clients, mac addresses..."
                className="pl-9 bg-muted/50 border-none focus-visible:ring-1"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </form>
          </div>

          <div className="flex items-center gap-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 px-2">
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                    {user?.name?.charAt(0) || "U"}
                  </div>
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{user?.name}</p>
                    <p className="text-xs leading-none text-muted-foreground">{user?.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/settings/profile" className="cursor-pointer flex items-center">
                    <UserCircle className="mr-2 h-4 w-4" />
                    <span>Profile Settings</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-destructive cursor-pointer">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
