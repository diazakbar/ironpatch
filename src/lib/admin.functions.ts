import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden");
}

export type AdminUser = {
  id: string;
  username: string;
  full_name: string;
  gender: string;
  created_at: string;
  onboarded_at: string | null;
  is_admin: boolean;
  readings: number;
  last_reading_at: string | null;
  avg_bpm: number | null;
  avg_spo2: number | null;
  avg_hb: number | null;
};

export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminUser[]> => {
    await assertAdmin(context);

    const [{ data: profiles, error: pErr }, { data: roles }, { data: readings, error: rErr }] =
      await Promise.all([
        context.supabase
          .from("profiles")
          .select("id, username, full_name, gender, created_at, onboarded_at")
          .order("created_at", { ascending: false }),
        context.supabase.from("user_roles").select("user_id, role"),
        context.supabase.from("readings").select("user_id, bpm, spo2, hb, measured_at"),
      ]);
    if (pErr) throw new Error(pErr.message);
    if (rErr) throw new Error(rErr.message);

    const adminIds = new Set(
      (roles ?? []).filter((r: any) => r.role === "admin").map((r: any) => r.user_id),
    );

    return (profiles ?? []).map((p: any) => {
      const mine = (readings ?? []).filter((r: any) => r.user_id === p.id);
      const n = mine.length;
      const sum = mine.reduce(
        (acc: any, r: any) => ({
          bpm: acc.bpm + r.bpm,
          spo2: acc.spo2 + r.spo2,
          hb: acc.hb + Number(r.hb),
        }),
        { bpm: 0, spo2: 0, hb: 0 },
      );
      const last = mine.reduce<string | null>(
        (acc, r: any) => (!acc || r.measured_at > acc ? r.measured_at : acc),
        null,
      );
      return {
        id: p.id,
        username: p.username,
        full_name: p.full_name,
        gender: p.gender,
        created_at: p.created_at,
        onboarded_at: p.onboarded_at,
        is_admin: adminIds.has(p.id),
        readings: n,
        last_reading_at: last,
        avg_bpm: n ? Math.round(sum.bpm / n) : null,
        avg_spo2: n ? Math.round(sum.spo2 / n) : null,
        avg_hb: n ? Number((sum.hb / n).toFixed(1)) : null,
      };
    });
  });

export const adminListReadings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => {
    if (!input?.userId) throw new Error("userId wajib diisi");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: rows, error } = await context.supabase
      .from("readings")
      .select("id, bpm, spo2, hb, measured_at")
      .eq("user_id", data.userId)
      .order("measured_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r: any) => ({
      id: r.id as string,
      bpm: r.bpm as number,
      spo2: r.spo2 as number,
      hb: Number(r.hb),
      measured_at: r.measured_at as string,
    }));
  });

export const adminClearReadings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => {
    if (!input?.userId) throw new Error("userId wajib diisi");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase.from("readings").delete().eq("user_id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminResetPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; password: string }) => {
    if (!input?.userId) throw new Error("userId wajib diisi");
    if (!input?.password || input.password.length < 6)
      throw new Error("Password minimal 6 karakter");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      password: data.password,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => {
    if (!input?.userId) throw new Error("userId wajib diisi");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) throw new Error("Tidak bisa menghapus akun sendiri");
    const { data: isTargetAdmin } = await context.supabase.rpc("has_role", {
      _user_id: data.userId,
      _role: "admin",
    });
    if (isTargetAdmin) throw new Error("Akun admin tidak bisa dihapus");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
