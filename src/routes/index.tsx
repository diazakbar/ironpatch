import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Heart } from "lucide-react";

import { useSession } from "@/lib/auth";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "IRONPATCH-MN — Monitor Vital Sign ESP32 via Bluetooth" },
      {
        name: "description",
        content:
          "Dashboard pemantauan detak jantung, SpO2, dan hemoglobin dari microneedle patch ESP32 melalui Web Bluetooth, dengan rekam medis pribadi per akun.",
      },
      { property: "og:title", content: "IRONPATCH-MN — Monitor Vital Sign ESP32" },
      {
        property: "og:description",
        content:
          "Pantau BPM, SpO2, dan hemoglobin secara real-time dari perangkat ESP32 lewat Bluetooth di browser.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { session, loading } = useSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    void navigate({ to: session ? "/dashboard" : "/auth", replace: true });
  }, [session, loading, navigate]);

  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Heart className="size-7" />
        </div>
        <h1 className="text-lg font-extrabold tracking-tight">IRONPATCH-MN</h1>
        <p className="text-xs text-muted-foreground">Menyiapkan sesi...</p>
      </div>
    </main>
  );
}
