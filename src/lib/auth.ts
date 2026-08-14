import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

const REMEMBER_KEY = "ironpatch.remember";

export function normalizeUsername(username: string) {
  return username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
}

/** Username dipakai sebagai identitas login; email sintetis hanya untuk backend auth. */
export function usernameToEmail(username: string) {
  return `${normalizeUsername(username)}@ironpatch.app`;
}

export type RememberedCreds = { username: string; password: string };

export function loadRemembered(): RememberedCreds | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(REMEMBER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(atob(raw)) as RememberedCreds;
    if (!parsed?.username) return null;
    return { username: parsed.username, password: parsed.password ?? "" };
  } catch {
    return null;
  }
}

export function saveRemembered(creds: RememberedCreds | null) {
  if (typeof window === "undefined") return;
  try {
    if (!creds) window.localStorage.removeItem(REMEMBER_KEY);
    else window.localStorage.setItem(REMEMBER_KEY, btoa(JSON.stringify(creds)));
  } catch {
    /* ignore */
  }
}

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });
    void supabase.auth.getSession().then(({ data: got }) => {
      setSession(got.session);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return { session, loading };
}
