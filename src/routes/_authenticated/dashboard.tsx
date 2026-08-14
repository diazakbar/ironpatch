import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Bluetooth,
  BluetoothConnected,
  Droplets,
  Heart,
  Info,
  LogOut,
  Play,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  Waves,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/auth";
import { useIsAdmin } from "@/lib/use-role";
import { deleteAllReadings, fetchProfile, fetchReadings, insertReading } from "@/lib/readings";
import { MEASURE_SECONDS, useBleMonitor, type Reading } from "@/lib/use-ble-monitor";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard IRONPATCH-MN — Monitor Vital Sign ESP32" },
      {
        name: "description",
        content:
          "Pantau detak jantung, SpO2, dan hemoglobin dari microneedle patch ESP32 lewat Bluetooth, dengan rekam medis pribadi per akun.",
      },
      { property: "og:title", content: "Dashboard IRONPATCH-MN" },
      {
        property: "og:description",
        content: "Rekam medis pribadi dan monitoring vital sign real-time dari perangkat ESP32.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function formatTime(ts: number) {
  const d = new Date(ts);
  return `${d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} · ${d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}`;
}

function Dashboard() {
  const { session } = useSession();
  const userId = session?.user.id ?? "";
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { isAdmin } = useIsAdmin(userId);

  const { data: profile } = useQuery({
    queryKey: ["profile", userId],
    queryFn: () => fetchProfile(userId),
    enabled: Boolean(userId),
  });

  useEffect(() => {
    if (profile && !profile.onboarded_at) void navigate({ to: "/welcome", replace: true });
  }, [profile, navigate]);


  const { data: history = [] } = useQuery({
    queryKey: ["readings", userId],
    queryFn: fetchReadings,
    enabled: Boolean(userId),
  });

  const onResult = useCallback(
    (reading: Reading) => {
      if (!userId) return;
      void insertReading(userId, reading)
        .then(() => queryClient.invalidateQueries({ queryKey: ["readings", userId] }))
        .catch((error) => console.error(error));
    },
    [userId, queryClient],
  );

  const {
    state,
    statusText,
    measuring,
    countdown,
    beatTick,
    live,
    supported,
    deviceName,
    reconnecting,
    forgetDevice,
    connect,
    startMeasure,
  } = useBleMonitor({ onResult });

  const connected = state === "connected";
  const latest = live ?? history[history.length - 1] ?? null;

  const clearHistory = useCallback(() => {
    if (!userId) return;
    void deleteAllReadings(userId)
      .then(() => queryClient.invalidateQueries({ queryKey: ["readings", userId] }))
      .catch((error) => console.error(error));
  }, [userId, queryClient]);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }, [queryClient, navigate]);

  const chartData = useMemo(
    () =>
      history.slice(-12).map((r) => ({
        label: new Date(r.ts).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        bpm: r.bpm,
        spo2: r.spo2,
      })),
    [history],
  );

  const avg = useMemo(() => {
    if (!history.length) return null;
    const sum = history.reduce(
      (acc, r) => ({ bpm: acc.bpm + r.bpm, spo2: acc.spo2 + r.spo2, hb: acc.hb + r.hb }),
      { bpm: 0, spo2: 0, hb: 0 },
    );
    return {
      bpm: Math.round(sum.bpm / history.length),
      spo2: Math.round(sum.spo2 / history.length),
      hb: (sum.hb / history.length).toFixed(1),
    };
  }, [history]);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      <TopBar
        connected={connected}
        state={state}
        deviceName={deviceName}
        fullName={profile?.full_name || profile?.username || "Pengguna"}
        username={profile?.username ?? ""}
        isAdmin={isAdmin}
        onSignOut={() => void signOut()}
      />

      {!supported && (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
          <p className="text-muted-foreground">
            Browser ini belum mendukung Web Bluetooth. Gunakan Chrome atau Edge (desktop /
            Android) melalui koneksi HTTPS.
          </p>
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <section className="panel relative overflow-hidden p-6 sm:p-8">
          <div
            className="pointer-events-none absolute inset-x-0 -top-24 h-56"
            style={{ backgroundImage: "var(--grad-glow)" }}
          />
          <div className="relative">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  Sesi Pengukuran
                </p>
                <h2 className="truncate text-xl font-bold sm:text-2xl">Live Vital Sign</h2>
              </div>
              <StatusPill measuring={measuring} connected={connected} />
            </div>

            <BpmDial
              beatTick={beatTick}
              measuring={measuring}
              countdown={countdown}
              bpm={latest?.bpm ?? null}
            />

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <VitalCard
                icon={<Droplets className="size-4" />}
                label="Saturasi Oksigen"
                unit="%"
                value={measuring ? null : (latest?.spo2 ?? null)}
                tone="spo2"
              />
              <VitalCard
                icon={<Waves className="size-4" />}
                label="Hemoglobin"
                unit="g/dL"
                value={measuring ? null : (latest?.hb ?? null)}
                tone="hb"
              />
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <ActionButton
                onClick={connect}
                disabled={measuring}
                variant={connected ? "ghost" : "primary"}
                icon={
                  connected ? (
                    <BluetoothConnected className="size-4" />
                  ) : (
                    <Bluetooth className="size-4" />
                  )
                }
              >
                {connected ? "Perangkat Aktif" : "Hubungkan Perangkat"}
              </ActionButton>
              <ActionButton
                onClick={startMeasure}
                disabled={!connected || measuring}
                variant="primary"
                icon={<Play className="size-4" />}
              >
                {measuring ? "Mengukur..." : `Mulai Cek (${MEASURE_SECONDS}s)`}
              </ActionButton>
            </div>

            <div className="mt-4 flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
              <p className="text-center text-xs text-muted-foreground sm:text-left">
                {reconnecting ? "Menyambungkan ulang perangkat tersimpan..." : statusText}
              </p>
              {deviceName ? (
                <button
                  type="button"
                  onClick={forgetDevice}
                  className="text-xs text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
                >
                  Lupakan perangkat
                </button>
              ) : null}
            </div>
          </div>
        </section>

        <div className="grid gap-5">
          <section className="panel p-6">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold">Tren Pengukuran</h2>
                <p className="text-xs text-muted-foreground">
                  12 sesi terakhir · BPM &amp; SpO₂
                </p>
              </div>
              <Activity className="size-5 shrink-0 text-primary" />
            </div>

            <div className="mt-5 h-52">
              {chartData.length > 1 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ left: -22, right: 4, top: 6 }}>
                    <defs>
                      <linearGradient id="gBpm" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--vital-bpm)" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="var(--vital-bpm)" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gSpo2" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--vital-spo2)" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="var(--vital-spo2)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 6" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                      tickLine={false}
                      axisLine={false}
                      width={44}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: 12,
                        fontSize: 12,
                        color: "var(--popover-foreground)",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="bpm"
                      stroke="var(--vital-bpm)"
                      strokeWidth={2}
                      fill="url(#gBpm)"
                    />
                    <Area
                      type="monotone"
                      dataKey="spo2"
                      stroke="var(--vital-spo2)"
                      strokeWidth={2}
                      fill="url(#gSpo2)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState text="Grafik muncul setelah minimal 2 pengukuran tersimpan." />
              )}
            </div>

            {avg && (
              <div className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-4">
                <AvgItem label="Rata BPM" value={avg.bpm} tone="bpm" />
                <AvgItem label="Rata SpO₂" value={avg.spo2} tone="spo2" />
                <AvgItem label="Rata Hb" value={avg.hb} tone="hb" />
              </div>
            )}
          </section>

          <section className="panel p-6">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold">Rekam Medis</h2>
                <p className="text-xs text-muted-foreground">
                  {history.length} catatan milik {profile?.username ?? "akun ini"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("Hapus seluruh data rekam medis?")) clearHistory();
                }}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-border bg-secondary px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
                Hapus
              </button>
            </div>

            <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
              {history.length === 0 ? (
                <EmptyState text="Belum ada data rekaman." />
              ) : (
                [...history].reverse().map((r) => <HistoryRow key={r.ts} reading={r} />)
              )}
            </div>
          </section>
        </div>
      </div>

      <footer className="mt-10 grid gap-3 border-t border-border pt-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} IRONPATCH-MN · Microneedle Patch Monitor
        </p>
        <Link
          to="/about"
          className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-secondary px-4 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
        >
          <Info className="size-3.5" />
          Tentang Kami
        </Link>
      </footer>
    </main>
  );
}

function TopBar({
  connected,
  state,
  deviceName,
  fullName,
  username,
  isAdmin,
  onSignOut,
}: {
  connected: boolean;
  state: string;
  deviceName: string | null;
  fullName: string;
  username: string;
  isAdmin: boolean;
  onSignOut: () => void;
}) {
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-border bg-card/60 px-4 py-3 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
          <Heart className="size-5" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-base font-extrabold tracking-tight sm:text-lg">
            IRONPATCH-MN
          </h1>
          <p className="truncate text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {fullName}
            {username ? ` · @${username}` : ""}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="hidden items-center gap-2 rounded-full border border-border bg-secondary px-3 py-1.5 sm:flex">
          <span
            className={`size-2 rounded-full ${connected ? "bg-primary" : state === "scanning" ? "bg-vital-spo2" : "bg-muted-foreground"}`}
          />
          <span className="text-[11px] font-semibold text-muted-foreground">
            {connected ? (deviceName ?? "Terhubung") : "Offline"}
          </span>
        </div>
        {isAdmin && (
          <Link
            to="/admin"
            className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/15"
          >
            <ShieldCheck className="size-3.5" />
            Admin
          </Link>
        )}
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-3 py-1.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive"
        >
          <LogOut className="size-3.5" />
          Keluar
        </button>
      </div>
    </header>
  );
}

function StatusPill({ measuring, connected }: { measuring: boolean; connected: boolean }) {
  const label = measuring ? "Merekam" : connected ? "Siap" : "Standby";
  return (
    <span className="shrink-0 rounded-full border border-border bg-secondary px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {label}
    </span>
  );
}

function BpmDial({
  beatTick,
  measuring,
  countdown,
  bpm,
}: {
  beatTick: number;
  measuring: boolean;
  countdown: number;
  bpm: number | null;
}) {
  const [pulse, setPulse] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setPulse(true);
    const t = setTimeout(() => setPulse(false), 450);
    return () => clearTimeout(t);
  }, [beatTick]);

  const progress = measuring ? 1 - countdown / MEASURE_SECONDS : 1;
  const radius = 96;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="mt-8 flex justify-center">
      <div className={`relative size-56 ${pulse ? "beat-pulse" : ""}`}>
        <svg viewBox="0 0 224 224" className="size-full -rotate-90">
          <circle
            cx="112"
            cy="112"
            r={radius}
            fill="none"
            stroke="var(--border)"
            strokeWidth="10"
          />
          <circle
            cx="112"
            cy="112"
            r={radius}
            fill="none"
            stroke={measuring ? "var(--vital-spo2)" : "var(--vital-bpm)"}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
            style={{ transition: "stroke-dashoffset 1s linear" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
          <span
            className={`num text-6xl leading-none font-extrabold ${measuring ? "text-vital-spo2" : "text-vital-bpm"}`}
          >
            {measuring ? countdown : (bpm ?? "--")}
          </span>
          <span className="text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">
            {measuring ? "Detik" : "BPM"}
          </span>
        </div>
      </div>
    </div>
  );
}

function VitalCard({
  icon,
  label,
  unit,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  unit: string;
  value: number | null;
  tone: "spo2" | "hb";
}) {
  const color = tone === "spo2" ? "text-vital-spo2" : "text-vital-hb";
  return (
    <div className="rounded-xl border border-border bg-secondary/50 p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className={color}>{icon}</span>
        <span className="truncate text-[11px] font-semibold uppercase tracking-wider">
          {label}
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className={`num text-3xl font-extrabold ${color}`}>{value ?? "--"}</span>
        <span className="text-xs font-semibold text-muted-foreground">{unit}</span>
      </div>
    </div>
  );
}

function ActionButton({
  children,
  onClick,
  disabled,
  icon,
  variant,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  icon: React.ReactNode;
  variant: "primary" | "ghost";
}) {
  const base =
    "inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-bold transition-all disabled:cursor-not-allowed disabled:opacity-45";
  const style =
    variant === "primary"
      ? "bg-primary text-primary-foreground hover:brightness-110 active:scale-[0.98]"
      : "border border-primary/40 bg-primary/10 text-primary hover:bg-primary/15 active:scale-[0.98]";
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${base} ${style}`}>
      {icon}
      {children}
    </button>
  );
}

function AvgItem({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: "bpm" | "spo2" | "hb";
}) {
  const color =
    tone === "bpm" ? "text-vital-bpm" : tone === "spo2" ? "text-vital-spo2" : "text-vital-hb";
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={`num text-lg font-extrabold ${color}`}>{value}</p>
    </div>
  );
}

function HistoryRow({ reading }: { reading: Reading }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="num text-sm font-extrabold text-vital-bpm">{reading.bpm} BPM</span>
        <span className="num text-sm font-extrabold text-vital-spo2">{reading.spo2}%</span>
        <span className="num text-sm font-extrabold text-vital-hb">{reading.hb} g/dL</span>
      </div>
      <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
        {formatTime(reading.ts)}
      </span>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="grid h-full min-h-24 place-items-center rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
      {text}
    </div>
  );
}
