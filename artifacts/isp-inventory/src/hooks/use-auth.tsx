import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useGetMe, useLogin, useLogout } from "@workspace/api-client-react";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import type { User, LoginInput } from "@workspace/api-client-react";
import { useLocation } from "wouter";

// Configure the api-client-react to use our token
setAuthTokenGetter(() => localStorage.getItem("isp_token"));

export type PermissionAction = "view" | "add" | "edit" | "delete" | "print";

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (data: LoginInput) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
  /** True super_admin — always has unrestricted access, bypasses the permission matrix. */
  isSuperAdmin: boolean;
  /** Checks whether the current user can perform `action` on `moduleKey`. */
  can: (moduleKey: string, action: PermissionAction) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(localStorage.getItem("isp_token"));
  const [, setLocation] = useLocation();

  const { data: user, isLoading, error } = useGetMe({
    query: {
      enabled: !!token,
      retry: false,
      queryKey: ["getMe"] as any,
    }
  });

  useEffect(() => {
    if (error) {
      // If unauthorized, clear token
      setToken(null);
      localStorage.removeItem("isp_token");
      setLocation("/login");
    }
  }, [error, setLocation]);

  const loginMutation = useLogin();
  const logoutMutation = useLogout();

  const login = async (data: LoginInput) => {
    const res = await loginMutation.mutateAsync({ data });
    setToken(res.token);
    localStorage.setItem("isp_token", res.token);
  };

  const logout = async () => {
    try {
      if (token) await logoutMutation.mutateAsync();
    } finally {
      setToken(null);
      localStorage.removeItem("isp_token");
      setLocation("/login");
    }
  };

  const isSuperAdmin = !!(user as any)?.isSuperAdmin || user?.role === "super_admin";

  const can = (moduleKey: string, action: PermissionAction): boolean => {
    if (isSuperAdmin) return true;
    const permissions = (user as any)?.permissions as Record<string, Record<string, boolean>> | undefined;
    return !!permissions?.[moduleKey]?.[action];
  };

  return (
    <AuthContext.Provider value={{ user: user || null, token, login, logout, isLoading, isSuperAdmin, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
