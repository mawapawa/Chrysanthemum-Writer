/**
 * Temporary Supabase connection test.
 *
 * Run from the browser console:
 *   import { testSupabaseConnection } from "./services/supabaseTest";
 *   testSupabaseConnection();
 *
 * Or import once in App.tsx to run on startup (remove after testing).
 */

import { supabase } from "./supabase";

export async function testSupabaseConnection(): Promise<void> {
  console.log("[SUPABASE TEST] Starting connection test...");

  if (!supabase) {
    console.error("[SUPABASE TEST] FAILED — Supabase client is null. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env");
    return;
  }

  try {
    const { data, error } = await supabase.from("profiles").select("*").limit(1);

    if (error) {
      console.error("[SUPABASE TEST] FAILED — Supabase responded with an error:", error.message, error);
      return;
    }

    console.log("[SUPABASE TEST] SUCCESS — Supabase client connected and can reach the public.profiles table.");
  } catch (err) {
    console.error("[SUPABASE TEST] FAILED — Could not reach Supabase:", err);
  }
}
