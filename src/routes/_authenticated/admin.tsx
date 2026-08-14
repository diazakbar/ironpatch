import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Activity,
  KeyRound,
  Loader2,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";

import { useSession } from "@/lib/auth";
import { useIsAdmin } from "@/lib/use-role";
import {
  adminClearReadings,
  adminDeleteUser,
  adminListReadings,
  adminListUsers,
  adminResetPassword,
  type AdminUser,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Panel Admin — Kelola Pengguna IRONPATCH-MN" },
      {
        name: "description",
        content:
          "Panel administrator IRONPATCH-MN untuk mengelola akun pengguna, meninjau rekam medis, mereset password, dan menghapus data.",
      },
      { property: "og:title", content: "Panel Admin IRONPATCH-MN" },
      {
        property: "og:description",
        content: "Kelola akun pengguna dan rekam medis vital sign dari satu panel administrator.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { session } = useSession();
  const userId = session?.user.id ?? "";
  const { isAdmin, loading } = useIsAdmin(userId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const listUsers = useServerFn(adminListUsers);
  const listReadings = useServerFn(adminListReadings);
  const clearReadings = useServerFn(adminClearReadings);
  const resetPassword = useServerFn(adminResetPassword);
  const deleteUser = useServerFn(adminDeleteUser);

  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => listUsers({}),
    enabled: isAdmin,
  });

  const { data: readings = [] } = useQuery({
    queryKey: ["admin-readings", selected?.id],
    queryFn: () => listReadings({ data: { userId: selected!.id } }),
    enabled: Boolean(selected?.id),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-readings"] });
  };

  const clearMutation = useMutation({
    mutationFn: (id: string) => clearReadings({ data: { userId: id } }),
    onSuccess: () => {
      setNotice("Rekam medis pengguna dihapus.");
      refresh();
    },
    onError: (e: Error) => setNotice(e.message),
  });

  const resetMutation = useMutation({
    mutationFn: (vars: { id: string; password: string }) =>
      resetPassword({ data: { userId: vars.id, password: vars.password } }),
    onSuccess: () => setNotice("Password berhasil direset."),
    onError: (e: Error) => setNotice(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteUser({ data: { userId: id } }),
    onSuccess: () => {
      setNotice("Akun pengguna dihapus.");
      setSelected(null);
      refresh();
    },
    onError: (e: Error) => setNotice(e.message),
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.username.toLowerCase().includes(q) || u.full_name.toLowerCase().includes(q),
    );
  }, [users, query]);

  const stats = useMemo(() => {
    const totalReadings = users.reduce((acc, u) => acc + u.readings, 0);
    return {
      users: users.length,
      readings: totalReadings,
      active: users.filter((u) => u.readings > 0).length,
    };
  }, [users]);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">
        Memeriksa akses...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <main className="mx-auto grid min-h-screen w-full max-w-md place-items-center px-4">
        <div className="panel w-full p-8 text-center">
          <ShieldCheck className="mx-auto size-8 text-destructive" />
          <h1 className="mt-3 text-lg font-extrabold">Akses ditolak</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Halaman ini khusus administrator IRONPATCH-MN.
          </p>
          <button
            type="button"
            onClick={() => void navigate({ to: "/dashboard", replace: true })}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground"
          >
            Kembali ke Dashboard
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-border bg-card/60 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
            <ShieldCheck className="size-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold tracking-tight sm:text-lg">
              Panel Admin
            </h1>
            <p className="truncate text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Manajemen pengguna &amp; rekam medis
            </p>
          </div>
        </div>
        <Link
          to="/dashboard"
          className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-secondary px-3 py-1.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Dashboard
        </Link>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <StatCard icon={<Users className="size-4" />} label="Total Pengguna" value={stats.users} />
        <StatCard
          icon={<Activity className="size-4" />}
          label="Total Rekam Medis"
          value={stats.readings}
        />
        <StatCard
          icon={<Activity className="size-4" />}
          label="Pengguna Aktif"
          value={stats.active}
        />
      </div>

      {notice && (
        <p className="mt-4 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-primary">
          {notice}
        </p>
      )}

      <section className="panel mt-5 p-5 sm:p-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">Daftar Pengguna</h2>
            <p className="text-xs text-muted-foreground">{filtered.length} akun ditampilkan</p>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-xl border border-border bg-secondary/50 px-3 py-2">
            <Search className="size-3.5 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama / username"
              className="w-32 bg-transparent text-xs outline-none placeholder:text-muted-foreground/60 sm:w-52"
            />
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {isLoading ? (
            <p className="py-6 text-center text-xs text-muted-foreground">Memuat pengguna...</p>
          ) : filtered.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              Tidak ada pengguna yang cocok.
            </p>
          ) : (
            filtered.map((u) => (
              <UserRow
                key={u.id}
                user={u}
                busy={
                  (clearMutation.isPending && clearMutation.variables === u.id) ||
                  (deleteMutation.isPending && deleteMutation.variables === u.id)
                }
                onDetail={() => {
                  setNotice(null);
                  setSelected(selected?.id === u.id ? null : u);
                }}
                onClear={() => {
                  if (window.confirm(`Hapus semua rekam medis @${u.username}?`))
                    clearMutation.mutate(u.id);
                }}
                onReset={() => {
                  const pwd = window.prompt(`Password baru untuk @${u.username} (min 6 karakter)`);
                  if (pwd) resetMutation.mutate({ id: u.id, password: pwd });
                }}
                onDelete={() => {
                  if (window.confirm(`Hapus permanen akun @${u.username} beserta datanya?`))
                    deleteMutation.mutate(u.id);
                }}
              />
            ))
          )}
        </div>
      </section>

      {selected && (
        <section className="panel mt-5 p-5 sm:p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold">
                Rekam Medis @{selected.username}
              </h2>
              <p className="text-xs text-muted-foreground">
                {selected.full_name} · {readings.length} catatan
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="shrink-0 rounded-full border border-border bg-secondary px-3 py-1.5 text-[11px] font-semibold text-muted-foreground"
            >
              Tutup
            </button>
          </div>

          <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
            {readings.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Belum ada rekam medis.
              </p>
            ) : (
              readings.map((r) => (
                <div
                  key={r.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3"
                >
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
                    <span className="num text-sm font-extrabold text-vital-bpm">{r.bpm} BPM</span>
                    <span className="num text-sm font-extrabold text-vital-spo2">{r.spo2}%</span>
                    <span className="num text-sm font-extrabold text-vital-hb">{r.hb} g/dL</span>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {new Date(r.measured_at).toLocaleString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </main>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-border bg-secondary/50 p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className="text-primary">{icon}</span>
        <span className="truncate text-[11px] font-semibold uppercase tracking-wider">{label}</span>
      </div>
      <p className="num mt-2 text-3xl font-extrabold text-foreground">{value}</p>
    </div>
  );
}

function UserRow({
  user,
  busy,
  onDetail,
  onClear,
  onReset,
  onDelete,
}: {
  user: AdminUser;
  busy: boolean;
  onDetail: () => void;
  onClear: () => void;
  onReset: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onDetail} className="min-w-0 text-left">
          <p className="truncate text-sm font-bold">
            {user.full_name || "Tanpa nama"}
            {user.is_admin && (
              <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                Admin
              </span>
            )}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            @{user.username} · {user.gender || "-"} · daftar{" "}
            {new Date(user.created_at).toLocaleDateString("id-ID")}
          </p>
        </button>
        <div className="flex shrink-0 items-center gap-2">
          {busy && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
          <IconBtn title="Reset password" onClick={onReset}>
            <KeyRound className="size-3.5" />
          </IconBtn>
          <IconBtn title="Hapus rekam medis" onClick={onClear}>
            <Activity className="size-3.5" />
          </IconBtn>
          {!user.is_admin && (
            <IconBtn title="Hapus akun" danger onClick={onDelete}>
              <Trash2 className="size-3.5" />
            </IconBtn>
          )}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-3 border-t border-border pt-3 text-center">
        <Metric label="Catatan" value={user.readings} />
        <Metric label="Rata BPM" value={user.avg_bpm ?? "--"} />
        <Metric label="Rata SpO₂" value={user.avg_spo2 ?? "--"} />
        <Metric label="Rata Hb" value={user.avg_hb ?? "--"} />
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="num text-sm font-extrabold">{value}</p>
    </div>
  );
}

function IconBtn({
  children,
  title,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  title: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`grid size-8 place-items-center rounded-lg border border-border bg-secondary text-muted-foreground transition-colors ${
        danger ? "hover:border-destructive/50 hover:text-destructive" : "hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
