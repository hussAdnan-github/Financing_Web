import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { type SystemUser, type UserRole, type UserStatus } from "@/mocks/dashboardData";

function rowToUser(row: Record<string, unknown>): SystemUser {
  return {
    id: row.id as string,
    name: row.name as string,
    email: row.email as string,
    phone: (row.phone as string) ?? "",
    role: row.role as UserRole,
    status: (row.status as UserStatus) ?? "active",
    assignedCount: (row.assigned_count as number) ?? 0,
    joinedAt: row.joined_at
      ? new Date(row.joined_at as string).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0],
    lastActive: (row.last_active as string) ?? new Date().toISOString(),
    initials: (row.initials as string) ?? (row.name as string).slice(0, 2),
  };
}

function userToRow(user: Partial<SystemUser>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (user.name !== undefined) row.name = user.name;
  if (user.email !== undefined) row.email = user.email;
  if (user.phone !== undefined) row.phone = user.phone;
  if (user.role !== undefined) row.role = user.role;
  if (user.status !== undefined) row.status = user.status;
  if (user.assignedCount !== undefined) row.assigned_count = user.assignedCount;
  if (user.initials !== undefined) row.initials = user.initials;
  row.updated_at = new Date().toISOString();
  return row;
}

export function useUsers() {
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("mock_profiles")
        .select("*")
        .order("joined_at", { ascending: true });

      if (err) throw err;

      if (data && data.length > 0) {
        setUsers(data.map((row) => rowToUser(row as Record<string, unknown>)));
      } else {
        setUsers([]);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();

    // Realtime subscription
    const channel = supabase
      .channel("mock_profiles_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "mock_profiles" }, (payload) => {
        if (payload.eventType === "INSERT") {
          const newUser = rowToUser(payload.new as Record<string, unknown>);
          setUsers((prev) => [...prev, newUser]);
        } else if (payload.eventType === "UPDATE") {
          const updated = rowToUser(payload.new as Record<string, unknown>);
          setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        } else if (payload.eventType === "DELETE") {
          setUsers((prev) => prev.filter((u) => u.id !== (payload.old as { id: string }).id));
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchUsers]);

  const addUser = useCallback(async (data: Omit<SystemUser, "id" | "assignedCount" | "joinedAt" | "lastActive">): Promise<SystemUser | null> => {
    const now = new Date().toISOString();
    const row = {
      id: `usr-${Date.now()}`,
      name: data.name,
      email: data.email,
      phone: data.phone,
      role: data.role,
      status: data.status,
      initials: data.initials || data.name.slice(0, 2),
      assigned_count: 0,
      joined_at: now,
      last_active: now,
    };

    const { data: inserted, error: err } = await supabase
      .from("mock_profiles")
      .insert(row)
      .select()
      .maybeSingle();

    if (err || !inserted) {
      setError(err?.message ?? "فشل إضافة المستخدم");
      return null;
    }

    const newUser = rowToUser(inserted as Record<string, unknown>);
    setUsers((prev) => [...prev, newUser]);
    return newUser;
  }, []);

  const updateUser = useCallback(async (id: string, updates: Partial<SystemUser>): Promise<boolean> => {
    const row = userToRow(updates);

    const { error: err } = await supabase
      .from("mock_profiles")
      .update(row)
      .eq("id", id);

    if (err) {
      setError(err.message);
      return false;
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, ...updates } : u))
    );
    return true;
  }, []);

  const deleteUser = useCallback(async (id: string): Promise<boolean> => {
    const { error: err } = await supabase
      .from("mock_profiles")
      .update({ status: "inactive" })
      .eq("id", id);

    if (err) {
      setError(err.message);
      return false;
    }

    setUsers((prev) => prev.filter((u) => u.id !== id));
    return true;
  }, []);

  const toggleStatus = useCallback(async (id: string, currentStatus: UserStatus): Promise<boolean> => {
    const nextStatus: UserStatus = currentStatus === "active" ? "suspended" : "active";
    return updateUser(id, { status: nextStatus });
  }, [updateUser]);

  return {
    users,
    isLoading,
    error,
    fetchUsers,
    addUser,
    updateUser,
    deleteUser,
    toggleStatus,
  };
}
