import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePermissions } from "@/hooks/usePermissions";
import {
  mockUsers,
  findMockUser,
  getMockSession,
  saveMockSession,
  clearMockSession,
  type MockUser,
} from "@/mocks/mockUsers";

export type UserRole = "employee" | "supervisor" | "auditor" | "manager" | "developer";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  initials: string;
}

const roleLabels: Record<UserRole, string> = {
  employee: "موظف",
  supervisor: "مشرف",
  auditor: "مدقق",
  manager: "مدير",
  developer: "مبرمج",
};

function mockToAuthUser(mock: MockUser): AuthUser {
  return {
    id: mock.id,
    name: mock.name,
    email: mock.email,
    role: mock.role as UserRole,
    initials: mock.initials,
  };
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMockMode, setIsMockMode] = useState(false);

  // تحميل الجلسة الحالية عند البداية
  useEffect(() => {
    let mounted = true;

    const loadSession = async () => {
      try {
        // أولاً: تحقق من الوضع الوهمي
        const mockSession = getMockSession();
        if (mockSession) {
          if (mounted) {
            setUser(mockToAuthUser(mockSession));
            setIsMockMode(true);
          }
          setIsLoading(false);
          return;
        }

        // ثانياً: حاول Supabase auth
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user && mounted) {
          await fetchProfile(session.user.id, mounted);
        }
      } catch {
        // ignore
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    loadSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return;
        if (event === "SIGNED_IN" && session?.user) {
          await fetchProfile(session.user.id, mounted);
          setIsMockMode(false);
        } else if (event === "SIGNED_OUT") {
          setUser(null);
          setIsMockMode(false);
        }
        setIsLoading(false);
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const fetchProfile = async (userId: string, mounted: boolean) => {
    try {
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("id, name, email, role, initials")
        .eq("id", userId)
        .maybeSingle();

      if (profileError || !data) return;

      if (mounted) {
        setUser({
          id: data.id,
          name: data.name,
          email: data.email,
          role: data.role as UserRole,
          initials: data.initials ?? data.name.slice(0, 2),
        });
      }
    } catch {
      // ignore
    }
  };

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    // أولاً: جرب الوضع الوهمي
    const mockUser = findMockUser(email, password);
    if (mockUser) {
      saveMockSession(mockUser);
      setUser(mockToAuthUser(mockUser));
      setIsMockMode(true);
      setIsLoading(false);
      return true;
    }

    // ثانياً: جرب Supabase auth
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError || !data.user) {
        setError("البريد الإلكتروني أو كلمة المرور غير صحيحة");
        setIsLoading(false);
        return false;
      }

      await supabase
        .from("profiles")
        .update({ last_active: new Date().toISOString() })
        .eq("id", data.user.id);

      setIsMockMode(false);
      setIsLoading(false);
      return true;
    } catch {
      setError("حدث خطأ أثناء تسجيل الدخول");
      setIsLoading(false);
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    clearMockSession();
    await supabase.auth.signOut();
    setUser(null);
    setIsMockMode(false);
    setError(null);
  }, []);

  const { checkPermission } = usePermissions();

  const hasPermission = useCallback(
    (permissionKey: string): boolean => {
      if (!user) return false;
      if (user.role === "manager") return true;
      if (user.role === "developer") return checkPermission(user.role, permissionKey);
      return checkPermission(user.role, permissionKey);
    },
    [user, checkPermission]
  );

  const isAuthenticated = !!user;

  return {
    user,
    isAuthenticated,
    isLoading,
    error,
    login,
    logout,
    hasPermission,
    isMockMode,
    roleLabel: user ? roleLabels[user.role] : null,
  };
}
