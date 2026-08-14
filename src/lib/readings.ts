import { supabase } from "@/integrations/supabase/client";
import type { Reading } from "@/lib/use-ble-monitor";

export async function fetchReadings(): Promise<Reading[]> {
  const { data, error } = await supabase
    .from("readings")
    .select("bpm, spo2, hb, measured_at")
    .order("measured_at", { ascending: true })
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    bpm: row.bpm,
    spo2: row.spo2,
    hb: Number(row.hb),
    ts: new Date(row.measured_at).getTime(),
  }));
}

export async function insertReading(userId: string, reading: Reading) {
  const { error } = await supabase.from("readings").insert({
    user_id: userId,
    bpm: Math.round(reading.bpm),
    spo2: Math.round(reading.spo2),
    hb: reading.hb,
    measured_at: new Date(reading.ts).toISOString(),
  });
  if (error) throw error;
}

export async function deleteAllReadings(userId: string) {
  const { error } = await supabase.from("readings").delete().eq("user_id", userId);
  if (error) throw error;
}

export type Profile = {
  full_name: string;
  gender: string;
  username: string;
  onboarded_at: string | null;
};

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, gender, username, onboarded_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function markOnboarded(userId: string) {
  const { error } = await supabase
    .from("profiles")
    .update({ onboarded_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) throw error;
}
