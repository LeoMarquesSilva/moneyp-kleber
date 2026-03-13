/**
 * Worker: busca jobs em fila no Supabase, executa o runner Playwright e envia o Excel para o Storage.
 * Requer: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SCR_USER, SCR_PASSWORD (e opcional SCR_BASE_URL).
 * Crie o bucket "scr-results" no Supabase Storage (público ou com política de leitura).
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { run } from "./runner.mjs";
import { uploadToDrive } from "./drive.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const POLL_MS = 3000;

function loadEnv() {
  const rootDir = path.resolve(__dirname, "..");
  const cwdEnv = path.join(process.cwd(), ".env");
  const envPath = fs.existsSync(cwdEnv) ? cwdEnv : path.join(rootDir, ".env");
  if (!fs.existsSync(envPath)) return;
  let content = fs.readFileSync(envPath, "utf-8");
  if (content.charCodeAt(0) === 0xfeff) content = content.slice(1);
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim().replace(/\r$/, "");
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "").replace(/\r$/, "");
    if (key && !process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !supabaseKey) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });

const urlMask = supabaseUrl.replace(/^https:\/\/(.{3}).*(.{4})$/, "https://$1***$2");
console.log("Worker SCR iniciado. Supabase:", urlMask);
console.log("Polling a cada", POLL_MS / 1000, "s. Aguardando jobs na tabela scr_jobs...");

async function processNextJob() {
  const { data: rows, error: fetchError } = await supabase
    .from("scr_jobs")
    .select("id, mes, ano, cnpjs, cnpjs_count, progress_total")
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(1);

  if (fetchError) {
    console.error("Erro ao buscar jobs:", fetchError.message);
    return false;
  }
  if (!rows || rows.length === 0) return false;

  const job = rows[0];
  console.log("Job encontrado:", job.id, "| CNPJs:", job.cnpjs?.length ?? 0);
  const cnpjs = Array.isArray(job.cnpjs) ? job.cnpjs : [];
  if (cnpjs.length === 0) {
    await supabase
      .from("scr_jobs")
      .update({ status: "failed", error_message: "Lista de CNPJs vazia", updated_at: new Date().toISOString() })
      .eq("id", job.id);
    return true;
  }

  const { error: updateErr } = await supabase
    .from("scr_jobs")
    .update({ status: "running", progress_current: 0, updated_at: new Date().toISOString() })
    .eq("id", job.id);

  if (updateErr) {
    console.error("Erro ao atualizar status para running:", updateErr.message);
    return false;
  }
  console.log("Status -> running. Iniciando Playwright...");

  const workDir = path.join(__dirname, "..", "tmp", job.id);
  const outputPath = path.join(workDir, "resultado_SCR.xlsx");

  const onProgress = async (current, total, status) => {
    await supabase
      .from("scr_jobs")
      .update({
        progress_current: current,
        progress_total: total,
        status: status || "running",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);
  };

  let runResult;
  try {
    runResult = await run(
      { mes: job.mes, ano: job.ano, cnpjs },
      workDir,
      outputPath,
      onProgress
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Runner error:", msg);
    await supabase
      .from("scr_jobs")
      .update({
        status: "failed",
        error_message: msg,
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);
    try {
      fs.rmSync(workDir, { recursive: true, force: true });
    } catch {}
    return true;
  }

  const { outputPath: resultPath, rows: resultRows } = runResult ?? { outputPath, rows: [] };

  if (resultRows.length > 0) {
    const rowsComJobId = resultRows.map((r) => ({
      job_id: job.id,
      cnpj: r.cnpj,
      nome: r.nome ?? null,
      responsabilidade_total: r.responsabilidade_total ?? null,
      total_vencido: r.total_vencido ?? null,
      total_prejuizo: r.total_prejuizo ?? null,
      carteira_a_vencer: r.carteira_a_vencer ?? null,
    }));
    const { error: insertErr } = await supabase.from("scr_resultados").insert(rowsComJobId);
    if (insertErr) {
      console.error("[Worker] Erro ao gravar scr_resultados:", insertErr.message);
    } else {
      console.log("[Worker] Gravados", rowsComJobId.length, "registros em scr_resultados para job", job.id);
    }
  }

  let fileBuffer;
  try {
    fileBuffer = fs.readFileSync(resultPath);
  } catch (readErr) {
    console.error("Erro ao ler Excel:", readErr);
    await supabase
      .from("scr_jobs")
      .update({
        status: "failed",
        error_message: "Arquivo Excel não encontrado após consolidar.",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
    return true;
  }

  try {
    fs.rmSync(workDir, { recursive: true, force: true });
  } catch {}

  const { data: tokenRow } = await supabase
    .from("google_drive_tokens")
    .select("refresh_token")
    .eq("id", 1)
    .maybeSingle();

  if (!tokenRow?.refresh_token) {
    console.error("[Worker] Google Drive não conectado. Peça ao usuário conectar em Configurações.");
    await supabase
      .from("scr_jobs")
      .update({
        status: "failed",
        error_message: "Google Drive não conectado. Vá em Configurações e clique em Conectar Google Drive.",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);
    return true;
  }

  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = now.toTimeString().slice(0, 5).replace(":", "-");
  const fileName = `SCR_${dateStr}_${timeStr}.xlsx`;

  let driveFileId;
  try {
    console.log("[Worker] Enviando Excel para Google Drive...");
    driveFileId = await uploadToDrive(fileBuffer, fileName, tokenRow.refresh_token, dateStr);
    console.log("[Worker] Arquivo salvo no Drive. ID:", driveFileId);
  } catch (driveErr) {
    const msg = driveErr instanceof Error ? driveErr.message : String(driveErr);
    console.error("Upload Google Drive falhou:", msg);
    await supabase
      .from("scr_jobs")
      .update({
        status: "failed",
        error_message: `Drive: ${msg}`,
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);
    return true;
  }

  const { error: completedUpdateErr } = await supabase
    .from("scr_jobs")
    .update({
      status: "completed",
      progress_current: job.progress_total ?? cnpjs.length,
      drive_file_id: driveFileId,
      storage_path: null,
      error_message: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", job.id);

  if (completedUpdateErr) {
    console.error("Erro ao atualizar status para completed:", completedUpdateErr.message);
    return true;
  }
  console.log("Job concluído e status atualizado:", job.id);
  return true;
}

async function loop() {
  while (true) {
    try {
      const had = await processNextJob();
      if (!had) await new Promise((r) => setTimeout(r, POLL_MS));
    } catch (e) {
      console.error("Worker error:", e);
      await new Promise((r) => setTimeout(r, POLL_MS));
    }
  }
}

loop().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
