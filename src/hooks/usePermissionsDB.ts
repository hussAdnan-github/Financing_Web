import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { permissionGroups, type UserRole, type PermissionGroup } from "@/mocks/dashboardData";

const LOCAL_KEY = "crm_permissions_v2";

function loadLocal(): PermissionGroup[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return permissionGroups;
    return JSON.parse(raw) as PermissionGroup[];
  } catch {
    return permissionGroups;
  }
}

function saveLocal(groups: PermissionGroup[]) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(groups));
}

export function usePermissionsDB() {
  const [groups, setGroups] = useState<PermissionGroup[]>(loadLocal);
  const [isSynced, setIsSynced] = useState(false);

  // تحميل الصلاحيات من Supabase عند البداية
  useEffect(() => {
    let mounted = true;

    const fetchPermissions = async () => {
      try {
        const { data, error } = await supabase
          .from("permissions_config")
          .select("permission_key, roles");

        if (error || !data || data.length === 0) {
          // أول تشغيل — نزرع البيانات الافتراضية
          await seedDefaultPermissions();
          return;
        }

        if (!mounted) return;

        // دمج البيانات من Supabase مع هيكل المجموعات
        const rolesMap: Record<string, Record<UserRole, boolean>> = {};
        data.forEach((row) => {
          rolesMap[row.permission_key] = row.roles as Record<UserRole, boolean>;
        });

        const merged = permissionGroups.map((group) => ({
          ...group,
          permissions: group.permissions.map((perm) => ({
            ...perm,
            roles: rolesMap[perm.key] ?? perm.roles,
          })),
        }));

        setGroups(merged);
        saveLocal(merged);
        setIsSynced(true);
      } catch {
        // fallback للـ localStorage
      }
    };

    fetchPermissions();
    return () => { mounted = false; };
  }, []);

  const seedDefaultPermissions = async () => {
    try {
      const rows = permissionGroups.flatMap((group) =>
        group.permissions.map((perm) => ({
          permission_key: perm.key,
          roles: perm.roles,
        }))
      );

      const { error } = await supabase
        .from("permissions_config")
        .insert(rows);

      if (!error) setIsSynced(true);
    } catch {
      // ignore
    }
  };

  const checkPermission = useCallback(
    (role: UserRole, permissionKey: string): boolean => {
      if (role === "manager") return true;
      for (const group of groups) {
        const perm = group.permissions.find((p) => p.key === permissionKey);
        if (perm) return perm.roles[role] ?? false;
      }
      return false;
    },
    [groups]
  );

  const togglePermission = useCallback(
    (groupIdx: number, permIdx: number, role: UserRole) => {
      if (role === "manager") return;
      setGroups((prev) => {
        const updated = prev.map((g, gi) => {
          if (gi !== groupIdx) return g;
          return {
            ...g,
            permissions: g.permissions.map((p, pi) => {
              if (pi !== permIdx) return p;
              return { ...p, roles: { ...p.roles, [role]: !p.roles[role] } };
            }),
          };
        });
        saveLocal(updated);
        return updated;
      });
    },
    []
  );

  const setRolePermission = useCallback(
    (permissionKey: string, role: UserRole, value: boolean) => {
      if (role === "manager") return;
      setGroups((prev) => {
        const updated = prev.map((g) => ({
          ...g,
          permissions: g.permissions.map((p) => {
            if (p.key !== permissionKey) return p;
            return { ...p, roles: { ...p.roles, [role]: value } };
          }),
        }));
        saveLocal(updated);
        return updated;
      });
    },
    []
  );

  // حفظ الصلاحيات في Supabase
  const saveToDatabase = useCallback(async (): Promise<boolean> => {
    try {
      const rows = groups.flatMap((group) =>
        group.permissions.map((perm) => ({
          permission_key: perm.key,
          roles: perm.roles,
          updated_at: new Date().toISOString(),
        }))
      );

      const { error } = await supabase
        .from("permissions_config")
        .upsert(rows, { onConflict: "permission_key" });

      if (error) throw error;
      setIsSynced(true);
      return true;
    } catch {
      return false;
    }
  }, [groups]);

  const resetToDefaults = useCallback(async () => {
    setGroups(permissionGroups);
    saveLocal(permissionGroups);

    try {
      const rows = permissionGroups.flatMap((group) =>
        group.permissions.map((perm) => ({
          permission_key: perm.key,
          roles: perm.roles,
          updated_at: new Date().toISOString(),
        }))
      );
      await supabase
        .from("permissions_config")
        .upsert(rows, { onConflict: "permission_key" });
    } catch {
      // ignore
    }
  }, []);

  const getRolePermCount = useCallback(
    (role: UserRole): number => {
      if (role === "manager") {
        return groups.reduce((acc, g) => acc + g.permissions.length, 0);
      }
      return groups.reduce(
        (acc, g) => acc + g.permissions.filter((p) => p.roles[role]).length,
        0
      );
    },
    [groups]
  );

  const getRolePermissions = useCallback(
    (role: UserRole): string[] => {
      const keys: string[] = [];
      for (const group of groups) {
        for (const perm of group.permissions) {
          if (role === "manager" || perm.roles[role]) {
            keys.push(perm.key);
          }
        }
      }
      return keys;
    },
    [groups]
  );

  const totalPerms = groups.reduce((acc, g) => acc + g.permissions.length, 0);

  return {
    groups,
    totalPerms,
    isSynced,
    checkPermission,
    togglePermission,
    setRolePermission,
    saveToDatabase,
    resetToDefaults,
    getRolePermissions,
    getRolePermCount,
  };
}
