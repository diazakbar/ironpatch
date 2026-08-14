import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bluetooth,
  Droplets,
  HeartPulse,
  Sparkles,
} from "lucide-react";

import { useSession } from "@/lib/auth";
import { fetchProfile, markOnboarded } from "@/lib/readings";

export const Route = createFileRoute("/_authenticated/welcome")({
  head: () => ({
    meta: [
      { title: "Selamat Datang — IRONPATCH-MN" },
      {
        name: "description",
        content:
          "Perkenalan singkat soal anemia dan cara kerja microneedle patch IRONPATCH-MN sebelum mulai memantau vital sign.",
      },
      { property: "og:title", content: "Selamat Datang di IRONPATCH-MN" },
      {
        property: "og:description",
        content: "Kenali anemia, patch pintar IRONPATCH-MN, dan cara memulai pemantauan.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WelcomePage,
});

type Card = {
  tag: string;
  icon: React.ReactNode;
  title: string;
  body: string;
  stats: { label: string; value: string; tone: string }[];
};

function WelcomePage() {
  const { session } = useSession();
  const userId = session?.user.id ?? "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [index, setIndex] = useState(0);
  const [finishing, setFinishing] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ["profile", userId],
    queryFn: () => fetchProfile(userId),
    enabled: Boolean(userId),
  });

  const firstName = useMemo(() => {
    const name = profile?.full_name?.trim() || profile?.username || "";
    return name ? name.split(" ")[0] : "Kamu";
  }, [profile]);

  const cards: Card[] = useMemo(
    () => [
      {
        tag: "Kenali dulu",
        icon: <Droplets className="size-4" />,
        title: "Apa itu anemia?",
        body: "Anemia adalah kondisi ketika tubuh kekurangan hemoglobin, zat dalam darah yang bertugas mengangkut oksigen ke seluruh tubuh — akibatnya badan gampang lemas, sulit konsentrasi, pusing, dan wajah terlihat pucat. Penyebab paling umum adalah kekurangan zat besi, entah karena pola makan, gangguan penyerapan, atau kehilangan darah.",
        stats: [
          { label: "Prevalensi global", value: "24,8%", tone: "text-[var(--vital-bpm)]" },
          { label: "Penyebab utama", value: "Def. zat besi", tone: "text-[var(--vital-hb)]" },
        ],
      },
      {
        tag: "Inovasi kami",
        icon: <Sparkles className="size-4" />,
        title: "Kenalan sama IRONPATCH-MN",
        body: "IRONPATCH-MN adalah tempelan kulit pintar (microneedle patch) yang menyalurkan zat besi, vitamin B6, B12, dan asam folat langsung ke kulit secara perlahan lewat jarum super halus berukuran mikro — tanpa rasa sakit dan tanpa efek samping mual seperti obat minum.",
        stats: [
          { label: "Detak jantung", value: "75 bpm", tone: "text-[var(--vital-bpm)]" },
          { label: "Kadar oksigen", value: "97%", tone: "text-[var(--vital-spo2)]" },
          { label: "Hemoglobin", value: "13.4 g/dL", tone: "text-[var(--vital-hb)]" },
        ],
      },
      {
        tag: "Cara pakai",
        icon: <Bluetooth className="size-4" />,
        title: "Sambungkan perangkatmu",
        body: "Tempelkan patch, nyalakan gelang sensor, lalu tekan tombol Hubungkan di dashboard. Aplikasi akan mencari perangkat lewat Bluetooth dan mengingatnya, jadi lain kali cukup dibuka dan tersambung otomatis.",
        stats: [
          { label: "Koneksi", value: "Bluetooth", tone: "text-primary" },
          { label: "Sekali sambung", value: "Auto-reconnect", tone: "text-primary" },
        ],
      },
      {
        tag: "Siap mulai",
        icon: <HeartPulse className="size-4" />,
        title: "Rekam medis pribadimu",
        body: "Setiap pengukuran tersimpan otomatis di akunmu — lengkap dengan grafik detak jantung, kadar oksigen, dan hemoglobin dari waktu ke waktu. Hanya kamu yang bisa melihatnya.",
        stats: [
          { label: "Privasi", value: "Per akun", tone: "text-primary" },
          { label: "Riwayat", value: "Tersimpan", tone: "text-[var(--vital-spo2)]" },
        ],
      },
    ],
    [],
  );

  const isLast = index === cards.length - 1;

  const finish = useCallback(async () => {
    setFinishing(true);
    try {
      if (userId) {
        await markOnboarded(userId);
        await queryClient.invalidateQueries({ queryKey: ["profile", userId] });
      }
    } catch (error) {
      console.error(error);
    } finally {
      void navigate({ to: "/dashboard", replace: true });
    }
  }, [userId, queryClient, navigate]);

  const card = cards[index]!;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-4 py-10 sm:px-6">
      <header className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Selamat datang
        </p>
        <h1 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
          Hai {firstName}. Yuk, kenalan sama{" "}
          <span className="text-[var(--vital-bpm)]">anemia</span> &amp; solusi tempelnya
        </h1>
      </header>

      <section className="panel relative overflow-hidden p-6 sm:p-8">
        <div
          className="pointer-events-none absolute inset-x-0 -top-24 h-56"
          style={{ backgroundImage: "var(--grad-glow)" }}
        />
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary">
            {card.icon}
            {card.tag}
          </span>

          <h2 className="mt-4 text-xl font-bold tracking-tight sm:text-2xl">{card.title}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{card.body}</p>

          <div className="mt-5 flex flex-wrap gap-3">
            {card.stats.map((s) => (
              <div
                key={s.label}
                className="min-w-[8rem] flex-1 rounded-xl border border-border bg-secondary/50 px-3 py-2.5"
              >
                <p className="num text-[10px] uppercase tracking-wider text-muted-foreground">
                  {s.label}
                </p>
                <p className={`num mt-1 text-base font-bold ${s.tone}`}>{s.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/60 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-35"
          aria-label="Sebelumnya"
        >
          <ArrowLeft className="size-4" />
        </button>

        <div className="flex flex-1 items-center justify-center gap-2">
          {cards.map((c, i) => (
            <span
              key={c.tag}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? "w-6 bg-primary" : "w-2 bg-border"
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          disabled={finishing}
          onClick={() => (isLast ? void finish() : setIndex((i) => i + 1))}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-45"
        >
          {isLast ? "Mulai" : "Lanjut"}
          <ArrowRight className="size-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => void finish()}
        disabled={finishing}
        className="mt-4 text-center text-[11px] text-muted-foreground underline-offset-4 hover:underline"
      >
        Lewati perkenalan
      </button>
    </main>
  );
}
