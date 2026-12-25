import { supabase } from "@/lib/supabase";

// Called daily by Vercel Cron (see vercel.json). Supabase's free plan pauses a
// project after ~7 days without activity; this tiny query keeps it awake.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // When CRON_SECRET is set in Vercel, Vercel sends it as a Bearer token;
  // reject anyone else so the endpoint can't be hammered by strangers.
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { error } = await supabase.from("tabs").select("id").limit(1);

  if (error) {
    console.error("Supabase keep-alive failed:", error);
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true, at: new Date().toISOString() });
}
