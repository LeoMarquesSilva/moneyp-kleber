/**
 * One-time script: gera a URL para você autorizar o app e obter o GOOGLE_REFRESH_TOKEN.
 * 1. Coloque GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no .env
 * 2. Rode: node scripts/get-google-refresh-token.mjs
 * 3. Abra a URL no navegador, faça login no Google, autorize e copie o código
 * 4. Cole o código aqui quando solicitado (ou passe como argumento)
 * 5. O script imprime o refresh_token; adicione no .env como GOOGLE_REFRESH_TOKEN=...
 */
import { google } from "googleapis";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import readline from "readline";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnv() {
  const envPath = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) {
    console.error("Arquivo .env não encontrado na raiz do projeto.");
    process.exit(1);
  }
  const content = fs.readFileSync(envPath, "utf-8");
  for (const line of content.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq <= 0) continue;
    const key = t.slice(0, eq).trim();
    const val = t.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error("Defina GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no .env");
  process.exit(1);
}

const oauth2Client = new google.auth.OAuth2(
  clientId,
  clientSecret,
  "urn:ietf:wg:oauth:2.0:oob"
);

const scopes = ["https://www.googleapis.com/auth/drive.file"];
const url = oauth2Client.generateAuthUrl({
  access_type: "offline",
  scope: scopes,
  prompt: "consent",
});

console.log("\n1. Abra esta URL no navegador:\n");
console.log(url);
console.log("\n2. Autorize o app e copie o código que o Google exibir.");
console.log("3. Cole o código abaixo (ou rode: node scripts/get-google-refresh-token.mjs <código>)\n");

const code = process.argv[2];
if (code) {
  oauth2Client.getToken(code).then(({ tokens }) => {
    if (tokens.refresh_token) {
      console.log("\nAdicione ao seu .env:\n");
      console.log("GOOGLE_REFRESH_TOKEN=" + tokens.refresh_token);
      console.log("");
    } else {
      console.log("Não foi retornado refresh_token. Tente revogar o acesso do app em https://myaccount.google.com/permissions e rode de novo, autorizando de novo.");
    }
  }).catch((e) => {
    console.error("Erro ao trocar código:", e.message);
    process.exit(1);
  });
} else {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.question("Código: ", (code) => {
    rl.close();
    if (!code.trim()) {
      console.log("Nenhum código informado.");
      process.exit(1);
    }
    oauth2Client.getToken(code.trim()).then(({ tokens }) => {
      if (tokens.refresh_token) {
        console.log("\nAdicione ao seu .env:\n");
        console.log("GOOGLE_REFRESH_TOKEN=" + tokens.refresh_token);
        console.log("");
      } else {
        console.log("Não foi retornado refresh_token. Revogue o acesso e autorize de novo.");
      }
    }).catch((e) => {
      console.error("Erro:", e.message);
      process.exit(1);
    });
  });
}
