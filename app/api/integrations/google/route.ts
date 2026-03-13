import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = createServerClient();
  if (!supabase) {
    return NextResponse.json({ connected: false }, { status: 200 });
  }
  const { data } = await supabase
    .from("google_drive_tokens")
    .select("refresh_token")
    .eq("id", 1)
    .maybeSingle();
  const connected = Boolean(data?.refresh_token);
  return NextResponse.json({ connected });
}
