import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Heart, Loader2, Lock, User, UserPlus, Users } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import {
  loadRemembered,
  normalizeUsername,
  saveRemembered,
  useSession,
  usernameToEmail,
} from "@/lib/auth";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Masuk / Daftar — IRONPATCH-MN" },
      {
        name: "description",
        content:
          "Masuk atau daftar akun IRONPATCH-MN untuk menyimpan rekam medis vital sign pribadi dari perangkat ESP32.",
      },
      { property: "og:title", content: "Masuk / Daftar — IRONPATCH-MN" },
      {
        property: "og:description",
        content: "Satu akun, satu rekam medis pribadi untuk monitoring BPM, SpO2, dan hemoglobin.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

type Mode = "login" | "register";

function AuthPage() {
  const navigate = useNavigate();
  const { session, loading: sessionLoading } = useSession();

  const [mode, setMode] = useState<Mode>("login");
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState("male");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = loadRemembered();
    if (saved) {
      setUsername(saved.username);
      setPassword(saved.password);
      setRemember(true);
    }
  }, []);

  useEffect(() => {
    if (!sessionLoading && session) void navigate({ to: "/dashboard", replace: true });
  }, [session, sessionLoading, navigate]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const uname = normalizeUsername(username);
    if (uname.length < 3) {
      setError("Username minimal 3 karakter (huruf/angka).");
      return;
    }
    if (password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }
    if (mode === "register" && fullName.trim().length < 2) {
      setError("Nama lengkap wajib diisi.");
      return;
    }

    setBusy(true);
    try {
      const email = usernameToEmail(uname);
      if (mode === "register") {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { username: uname, full_name: fullName.trim(), gender },
          },
        });
        if (signUpError) {
          setError(
            signUpError.message.toLowerCase().includes("already")
              ? "Username sudah dipakai. Coba yang lain."
              : signUpError.message,
          );
          return;
        }
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        setError("Username atau password salah.");
        return;
      }

      saveRemembered(remember ? { username: uname, password } : null);
      void navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      console.error(err);
      setError("Terjadi kesalahan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center gap-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
          <Heart className="size-6" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-extrabold tracking-tight">IRONPATCH-MN</h1>
          <p className="truncate text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Microneedle Patch Monitor
          </p>
        </div>
      </div>

      <section className="panel relative overflow-hidden p-6 sm:p-8">
        <div
          className="pointer-events-none absolute inset-x-0 -top-24 h-56"
          style={{ backgroundImage: "var(--grad-glow)" }}
        />
        <div className="relative">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-secondary/60 p-1">
            {(["login", "register"] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                  mode === m
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m === "login" ? "Masuk" : "Daftar"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "register" && (
              <>
                <Field label="Nama Lengkap" icon={<User className="size-4" />}>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    maxLength={80}
                    placeholder="Nama sesuai identitas"
                    className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
                  />
                </Field>

                <Field label="Jenis Kelamin" icon={<Users className="size-4" />}>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full bg-transparent text-sm outline-none [&>option]:bg-card"
                  >
                    <option value="male">Laki-laki</option>
                    <option value="female">Perempuan</option>
                    <option value="other">Lainnya</option>
                  </select>
                </Field>
              </>
            )}

            <Field label="Username" icon={<UserPlus className="size-4" />}>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                maxLength={32}
                placeholder="username"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
              />
            </Field>

            <Field label="Password" icon={<Lock className="size-4" />}>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                maxLength={72}
                placeholder="••••••"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
              />
            </Field>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="size-4 accent-[var(--primary)]"
              />
              Ingat username &amp; password di perangkat ini
            </label>

            {error && (
              <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-bold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {mode === "login" ? "Masuk" : "Daftar & Masuk"}
            </button>
          </form>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted-foreground">
            Login memakai username — tiap akun punya rekam medis sendiri.
          </p>
        </div>
      </section>
    </main>
  );
}

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="block rounded-xl border border-border bg-secondary/50 px-4 py-3">
      <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        <span className="text-primary">{icon}</span>
        {label}
      </span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
