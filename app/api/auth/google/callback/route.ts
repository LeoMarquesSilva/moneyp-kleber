import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { google } from "googleapis";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  const origin = new URL(request.url).origin;
  const redirectBase = `${origin}/configuracoes`;

  if (error) {
    return NextResponse.redirect(`${redirectBase}?error=${encodeURIComponent(error)}`);
  }
  if (!code) {
    return NextResponse.redirect(`${redirectBase}?error=missing_code`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${redirectBase}?error=env_missing`);
  }

  const redirectUri = `${origin}/api/auth/google/callback`;
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);

  try {
    const { tokens } = await oauth2Client.getToken(code);
    const refreshToken = tokens.refresh_token;
    if (!refreshToken) {
      return NextResponse.redirect(`${redirectBase}?error=no_refresh_token`);
    }

    const supabase = createServerClient();
    if (!supabase) {
      return NextResponse.redirect(`${redirectBase}?error=supabase`);
    }

    await supabase.from("google_drive_tokens").upsert(
      {
        id: 1,
        refresh_token: refreshToken,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    return NextResponse.redirect(`${redirectBase}?connected=1`);
  } catch (e) {
    console.error("Google callback error:", e);
    return NextResponse.redirect(
      `${redirectBase}?error=${encodeURIComponent(e instanceof Error ? e.message : "erro")}`
    );
  }
}
