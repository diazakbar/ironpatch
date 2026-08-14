// Guarded PWA service-worker registration.
// Only ever registers in a published production context — never in dev,
// the Lovable preview, an iframe, or when ?sw=off is present. Any refused
// context unregisters a previously-registered /sw.js first.

function isForbiddenHost(hostname: string): boolean {
  if (hostname.startsWith("id-preview--") || hostname.startsWith("preview--")) {
    return true;
  }
  const denylist = [
    "lovableproject.com",
    "lovableproject-dev.com",
    "beta.lovable.dev",
  ];
  return denylist.some(
    (d) => hostname === d || hostname.endsWith("." + d),
  );
}

function unregisterMatching(): void {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => reg.unregister());
    });
  }
}

export function registerPWA(): void {
  if (!import.meta.env.PROD) {
    unregisterMatching();
    return;
  }
  if (typeof window === "undefined") return;
  if (window.self !== window.top) {
    unregisterMatching();
    return;
  }
  const hostname = window.location.hostname;
  if (isForbiddenHost(hostname)) {
    unregisterMatching();
    return;
  }
  if (new URLSearchParams(window.location.search).has("sw=off")) {
    unregisterMatching();
    return;
  }
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* registration is best-effort; never break the app */
    });
  }
}
