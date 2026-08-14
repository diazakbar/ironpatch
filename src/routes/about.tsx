import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Heart } from "lucide-react";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "Tentang Kami — IRONPATCH-MN" },
      {
        name: "description",
        content:
          "Profil tim dan cerita di balik IRONPATCH-MN, microneedle patch dan monitor vital sign berbasis ESP32 untuk deteksi anemia.",
      },
      { property: "og:title", content: "Tentang Kami — IRONPATCH-MN" },
      {
        property: "og:description",
        content: "Kenali tim dan misi di balik inovasi microneedle patch IRONPATCH-MN.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-20 pt-8 sm:px-6">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-3 py-1.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Kembali
      </Link>

      <section className="panel relative mt-6 overflow-hidden p-6 sm:p-10">
        <div
          className="pointer-events-none absolute inset-x-0 -top-24 h-56"
          style={{ backgroundImage: "var(--grad-glow)" }}
        />
        <div className="relative">
          <div className="grid size-12 place-items-center rounded-xl bg-primary/15 text-primary">
            <Heart className="size-6" />
          </div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Tentang Kami
          </p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            IRONPATCH-MN
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Halaman ini masih disiapkan. Nanti di sini akan ada cerita tim, misi, dan detail
            inovasi microneedle patch IRONPATCH-MN.
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <Placeholder title="Profil Tim" />
            <Placeholder title="Misi & Visi" />
            <Placeholder title="Teknologi" />
            <Placeholder title="Kontak" />
          </div>
        </div>
      </section>
    </main>
  );
}

function Placeholder({ title }: { title: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-secondary/40 p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      <p className="mt-2 text-xs text-muted-foreground/70">Konten menyusul.</p>
    </div>
  );
}
