/**
 * Download de arquivo do Google Drive (usado pela API de download).
 * Usa refresh token salvo no Supabase (tabela google_drive_tokens).
 * GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET vêm do .env.
 */
import { google } from "googleapis";
import { createServerClient } from "@/lib/supabase/server";

function getOAuth2Client(refreshToken: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET devem estar no .env");
  }
  if (!refreshToken) {
    throw new Error("Conecte o Google Drive em Configurações.");
  }
  const oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    "urn:ietf:wg:oauth:2.0:oob"
  );
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return oauth2Client;
}

export async function getGoogleRefreshToken(): Promise<string | null> {
  const supabase = createServerClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("google_drive_tokens")
    .select("refresh_token")
    .eq("id", 1)
    .maybeSingle();
  return data?.refresh_token ?? null;
}

export async function downloadFromDrive(fileId: string): Promise<Buffer> {
  const refreshToken = await getGoogleRefreshToken();
  if (!refreshToken) throw new Error("Google Drive não conectado. Vá em Configurações e conecte.");
  const auth = getOAuth2Client(refreshToken);
  const drive = google.drive({ version: "v3", auth });
  const res = await drive.files.get(
    { fileId, alt: "media" },
    { responseType: "arraybuffer" }
  );
  const data = res.data as ArrayBuffer | Buffer;
  return Buffer.isBuffer(data) ? data : Buffer.from(data);
}
