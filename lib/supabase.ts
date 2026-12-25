import { createClient } from "@supabase/supabase-js";

// Set in .env.local (local) and in Vercel's Environment Variables (live site).
// Next.js only inlines NEXT_PUBLIC_ variables when they are read by name like this.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Set them in .env.local and in Vercel."
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
