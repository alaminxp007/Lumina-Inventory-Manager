import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Bell, Building2, Loader2, Send, ImageIcon, Upload, X, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

type AppSettings = {
  company_name: string;
  logo_url: string | null;
  telegram_bot_token: string | null;
  telegram_chat_id: string | null;
  telegram_enabled: string;
};

function Section({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="bg-card border rounded-xl p-6 space-y-5">
      <div className="flex items-center gap-2 pb-3 border-b">
        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <h2 className="font-semibold">{title}</h2>
      </div>
      {children}
    </div>
  );
}

export default function SettingsGeneral() {
  const { can } = useAuth();
  const canEdit = can("general", "edit");
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [companyName, setCompanyName] = useState("Lumina");
  const [logoUrl, setLogoUrl] = useState("");
  const [tgToken, setTgToken] = useState("");
  const [tgChatId, setTgChatId] = useState("");
  const [tgEnabled, setTgEnabled] = useState(false);

  function authHeaders(): HeadersInit {
    const token = localStorage.getItem("isp_token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  useEffect(() => {
    fetch(`/api/settings`, { headers: authHeaders() })
      .then((r) => r.json())
      .then((d: AppSettings) => {
        setCompanyName(d.company_name || "Lumina");
        setLogoUrl(d.logo_url || "");
        setTgToken(d.telegram_bot_token || "");
        setTgChatId(d.telegram_chat_id || "");
        setTgEnabled(d.telegram_enabled === "true");
      })
      .catch(() => toast({ title: "Failed to load settings", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, []);

  async function saveSection(patch: Record<string, string>) {
    setSaving(true);
    try {
      const res = await fetch(`/api/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error();
      toast({ title: "Settings saved" });
      // Reload page so layout name updates
      window.dispatchEvent(new CustomEvent("app-settings-changed"));
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function uploadLogo(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("logo", file);
      const res = await fetch(`/api/settings/logo/upload`, { method: "POST", body: form, headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setLogoUrl(data.url);
      toast({ title: "Logo uploaded!" });
      window.dispatchEvent(new CustomEvent("app-settings-changed"));
    } catch (e: any) {
      toast({ title: "Upload failed", description: e.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  }

  async function testTelegram() {
    setTesting(true);
    try {
      const res = await fetch(`/api/settings/telegram/test`, { method: "POST", headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unknown error");
      toast({ title: "✅ Test message sent to Telegram!" });
    } catch (e: any) {
      toast({ title: "Telegram test failed", description: e.message, variant: "destructive" });
    } finally {
      setTesting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><SlidersHorizontal className="h-6 w-6 text-primary" />General Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage your company profile and integrations</p>
      </div>

      {/* ── Company Profile ── */}
      <Section title="Company Profile" icon={Building2}>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Company / Inventory Name</Label>
            <Input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Lumina"
              maxLength={60}
              disabled={!canEdit}
            />
            <p className="text-xs text-muted-foreground">Shown in the sidebar and login page.</p>
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-1.5">
              <ImageIcon className="h-3.5 w-3.5" /> Logo <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>

            {/* Upload button + preview */}
            <div className="flex items-center gap-3">
              {logoUrl ? (
                <div className="relative group">
                  <img
                    src={logoUrl}
                    alt="Logo"
                    className="h-14 w-14 rounded-xl object-contain border-2 border-border bg-muted/20 p-1"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                  />
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setLogoUrl("")}
                      className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-destructive text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="h-14 w-14 rounded-xl border-2 border-dashed border-border bg-muted/20 flex items-center justify-center text-muted-foreground">
                  <ImageIcon className="h-6 w-6" />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadLogo(file);
                    e.target.value = "";
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading || !canEdit}
                  className="h-8 text-xs"
                >
                  {uploading
                    ? <><Loader2 className="h-3 w-3 mr-1.5 animate-spin" />Uploading…</>
                    : <><Upload className="h-3 w-3 mr-1.5" />Upload file</>}
                </Button>
                <span className="text-[11px] text-muted-foreground">PNG, JPG, SVG · max 2 MB</span>
              </div>
            </div>

            {/* OR paste URL */}
            <div className="flex items-center gap-2 pt-1">
              <div className="h-px flex-1 bg-border" />
              <span className="text-[10px] text-muted-foreground uppercase tracking-wide">or paste URL</span>
              <div className="h-px flex-1 bg-border" />
            </div>
            <Input
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://example.com/logo.png"
              type="url"
              className="text-xs h-8"
              disabled={!canEdit}
            />
            <p className="text-xs text-muted-foreground">Shown in the sidebar instead of the default icon.</p>
          </div>
        </div>

        {canEdit && (
        <Button
          onClick={() => saveSection({ company_name: companyName, logo_url: logoUrl })}
          disabled={saving}
          size="sm"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />}
          Save Profile
        </Button>
        )}
      </Section>

      {/* ── Telegram Notifications ── */}
      <Section title="Telegram Notifications" icon={Bell}>
        <p className="text-sm text-muted-foreground -mt-2">
          Get a Telegram message every time a product is assigned to a client.
          <a
            href="https://core.telegram.org/bots#how-do-i-create-a-bot"
            target="_blank"
            rel="noreferrer"
            className="text-primary underline ml-1"
          >
            How to create a bot →
          </a>
        </p>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Bot Token</Label>
            <Input
              value={tgToken}
              onChange={(e) => setTgToken(e.target.value)}
              placeholder="123456789:AABBccDDee..."
              type="password"
              disabled={!canEdit}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Chat ID</Label>
            <Input
              value={tgChatId}
              onChange={(e) => setTgChatId(e.target.value)}
              placeholder="-100123456789 or your personal chat ID"
              disabled={!canEdit}
            />
            <p className="text-xs text-muted-foreground">
              Send a message to your bot, then visit{" "}
              <code className="bg-muted px-1 rounded text-[11px]">
                https://api.telegram.org/bot&lt;TOKEN&gt;/getUpdates
              </code>{" "}
              to find your chat ID.
            </p>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <Switch
              checked={tgEnabled}
              onCheckedChange={setTgEnabled}
              id="tg-enabled"
              disabled={!canEdit}
            />
            <Label htmlFor="tg-enabled" className="cursor-pointer">
              Enable notifications
            </Label>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          {canEdit && (
            <Button
              onClick={() => saveSection({
                telegram_bot_token: tgToken,
                telegram_chat_id: tgChatId,
                telegram_enabled: tgEnabled ? "true" : "false",
              })}
              disabled={saving}
              size="sm"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />}
              Save Telegram Settings
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={testTelegram}
            disabled={testing || !tgToken || !tgChatId}
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Send className="h-3.5 w-3.5 mr-2" />}
            Send Test Message
          </Button>
        </div>
      </Section>
    </div>
  );
}
