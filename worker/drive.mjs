/**
 * Upload e download de arquivos no Google Drive via API.
 * Requer no .env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN.
 * Para obter o refresh token: rode uma vez `node scripts/get-google-refresh-token.mjs`
 */
import { google } from "googleapis";
import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnv() {
  const envPath = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) return;
  let content = fs.readFileSync(envPath, "utf-8");
  if (content.charCodeAt(0) === 0xfeff) content = content.slice(1);
  for (const line of content.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq <= 0) continue;
    const key = t.slice(0, eq).trim().replace(/\r$/, "");
    const val = t.slice(eq + 1).trim().replace(/^["']|["']$/g, "").replace(/\r$/, "");
    if (key && !process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const DRIVE_FOLDER_NAME = "SCR Resultados";

function getOAuth2Client(refreshToken) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error("Conecte o Google Drive em Configurações no sistema (e defina GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no .env).");
  }
  const oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    "urn:ietf:wg:oauth:2.0:oob"
  );
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return oauth2Client;
}

/**
 * Upload de um buffer para o Google Drive.
 * Estrutura: "SCR Resultados" / YYYY-MM-DD / SCR_YYYY-MM-DD_HH-mm.xlsx
 * @param {Buffer} fileBuffer
 * @param {string} fileName - ex: SCR_2025-03-13_14-35.xlsx
 * @param {string} refreshToken - token salvo no Supabase (google_drive_tokens)
 * @param {string} [dateFolder] - pasta por data, ex: 2025-03-13
 * @returns {Promise<string>} ID do arquivo no Drive
 */
export async function uploadToDrive(fileBuffer, fileName, refreshToken, dateFolder) {
  const auth = getOAuth2Client(refreshToken);
  const drive = google.drive({ version: "v3", auth });

  let parentId = null;
  const { data: rootFiles } = await drive.files.list({
    q: "mimeType='application/vnd.google-apps.folder' and name='" + DRIVE_FOLDER_NAME.replace(/'/g, "\\'") + "' and trashed=false",
    fields: "files(id, name)",
    spaces: "drive",
  });
  if (rootFiles.files && rootFiles.files.length > 0) {
    parentId = rootFiles.files[0].id;
  } else {
    const res = await drive.files.create({
      requestBody: {
        name: DRIVE_FOLDER_NAME,
        mimeType: "application/vnd.google-apps.folder",
      },
      fields: "id",
    });
    parentId = res.data.id;
  }

  if (dateFolder && parentId) {
    const { data: dateFiles } = await drive.files.list({
      q: "mimeType='application/vnd.google-apps.folder' and name='" + dateFolder.replace(/'/g, "\\'") + "' and '" + parentId + "' in parents and trashed=false",
      fields: "files(id, name)",
      spaces: "drive",
    });
    if (dateFiles.files && dateFiles.files.length > 0) {
      parentId = dateFiles.files[0].id;
    } else {
      const res = await drive.files.create({
        requestBody: {
          name: dateFolder,
          mimeType: "application/vnd.google-apps.folder",
          parents: [parentId],
        },
        fields: "id",
      });
      parentId = res.data.id;
    }
  }

  const res = await drive.files.create({
    requestBody: {
      name: fileName,
      parents: parentId ? [parentId] : undefined,
    },
    media: {
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      body: Readable.from(fileBuffer),
    },
    fields: "id",
  });

  return res.data.id;
}

/**
 * Download de arquivo do Google Drive pelo ID.
 * @param {string} fileId - ID do arquivo no Drive
 * @param {string} refreshToken - token do Supabase (google_drive_tokens)
 * @returns {Promise<Buffer>}
 */
export async function downloadFromDrive(fileId, refreshToken) {
  const auth = getOAuth2Client(refreshToken);
  const drive = google.drive({ version: "v3", auth });
  const res = await drive.files.get(
    { fileId, alt: "media" },
    { responseType: "arraybuffer" }
  );
  const data = res.data;
  return Buffer.isBuffer(data) ? data : Buffer.from(data);
}

