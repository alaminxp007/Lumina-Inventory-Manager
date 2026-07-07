const ROLE_STYLES: Record<string, string> = {
  super_admin: "bg-red-100 text-red-800 border-red-200",
  admin:       "bg-purple-100 text-purple-800 border-purple-200",
  employee:    "bg-blue-100 text-blue-800 border-blue-200",
  viewer:      "bg-gray-100 text-gray-800 border-gray-200",
};

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin:       "Admin",
  employee:    "Employee",
  viewer:      "Viewer",
};

export function RoleBadge({ role }: { role?: string | null }) {
  if (!role) return null;
  const cls   = ROLE_STYLES[role] ?? "bg-gray-100 text-gray-800 border-gray-200";
  const label = ROLE_LABELS[role] ?? role;
  return (
    <span
      className={`inline-flex items-center shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded border leading-none ${cls}`}
    >
      {label}
    </span>
  );
}
