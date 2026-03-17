/**
 * Script para corrigir valores numéricos em scr_resultados que foram gravados
 * com o parseNum antigo (que removia todos os pontos).
 *
 * Baixa o Excel de cada job do Google Drive, re-parseia com a lógica correta
 * e atualiza os registros no banco.
 *
 * Uso: node scripts/fix-resultados-numeros.mjs [--dry-run]
 *
 * Requer: .env com NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 *         Google Drive conectado (refresh_token em google_drive_tokens)
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import XLSX from "xlsx";
import { downloadFromDrive } from "../worker/drive.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnv() {
  const envPath = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) {
    console.error("Arquivo .env não encontrado.");
    process.exit(1);
  }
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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !supabaseKey) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });

const DRY_RUN = process.argv.includes("--dry-run");

function findColIndex(headers, ...patterns) {
  const h = headers.map((x) => String(x ?? "").toLowerCase().trim());
  for (const p of patterns) {
    const k = String(p).toLowerCase();
    const i = h.findIndex((x) => x.includes(k));
    if (i >= 0) return i;
  }
  return -1;
}

/**
 * Parseia número em formato brasileiro (4.797.111,47) ou americano (4797111.47).
 * Mesma lógica corrigida do runner.mjs.
 */
function parseNum(val) {
  if (val == null || val === "") return null;
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  const s = String(val).replace(/\s/g, "").trim();
  if (!s) return null;
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  let normalized;
  if (hasComma) {
    normalized = s.replace(/\./g, "").replace(",", ".");
  } else if (hasDot) {
    const parts = s.split(".");
    if (parts.length === 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
      normalized = s;
    } else {
      normalized = s.replace(/\./g, "");
    }
  } else {
    normalized = s;
  }
  const n = parseFloat(normalized);
  return Number.isNaN(n) ? null : n;
}

/**
 * Lê o buffer do Excel e extrai as linhas com valores re-parseados.
 */
function parseExcelToRows(buffer) {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const todasLinhas = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });

  if (todasLinhas.length <= 1) return [];

  const headers = todasLinhas[0].map((h) => String(h ?? "").trim());
  const idxCnpj = findColIndex(headers, "cnpj_consultado", "cnpj") >= 0 ? findColIndex(headers, "cnpj_consultado", "cnpj") : 0;
  const idxNome = findColIndex(headers, "nome", "razão", "razao", "perfil", "titular");
  const idxRespTotal = findColIndex(headers, "responsabilidade total", "responsabilidade");
  const idxTotalVencido = findColIndex(headers, "total vencido", "vencido");
  const idxTotalPrejuizo = findColIndex(headers, "total prejuízo", "total prejuizo", "prejuízo", "prejuizo");
  const idxCarteira = findColIndex(headers, "carteira a vencer", "a vencer");

  const rows = [];
  for (let i = 1; i < todasLinhas.length; i++) {
    const row = todasLinhas[i];
    if (!Array.isArray(row)) continue;
    const cnpjVal = String(row[idxCnpj] ?? "").replace(/\D/g, "").trim();
    if (!cnpjVal) continue;
    const nomeVal = idxNome >= 0 && row[idxNome] != null ? String(row[idxNome]).trim() : null;
    rows.push({
      cnpj: cnpjVal,
      nome: nomeVal || null,
      responsabilidade_total: idxRespTotal >= 0 ? parseNum(row[idxRespTotal]) : null,
      total_vencido: idxTotalVencido >= 0 ? parseNum(row[idxTotalVencido]) : null,
      total_prejuizo: idxTotalPrejuizo >= 0 ? parseNum(row[idxTotalPrejuizo]) : null,
      carteira_a_vencer: idxCarteira >= 0 ? parseNum(row[idxCarteira]) : null,
    });
  }
  return rows;
}

async function main() {
  if (DRY_RUN) {
    console.log("Modo --dry-run: nenhuma alteração será feita no banco.\n");
  }

  const { data: tokenRow, error: tokenErr } = await supabase
    .from("google_drive_tokens")
    .select("refresh_token")
    .eq("id", 1)
    .maybeSingle();

  if (tokenErr || !tokenRow?.refresh_token) {
    console.error("Google Drive não conectado. Conecte em Configurações.");
    process.exit(1);
  }

  const { data: jobs, error: jobsErr } = await supabase
    .from("scr_jobs")
    .select("id, mes, ano, drive_file_id")
    .eq("status", "completed")
    .not("drive_file_id", "is", null);

  if (jobsErr) {
    console.error("Erro ao buscar jobs:", jobsErr.message);
    process.exit(1);
  }

  if (!jobs?.length) {
    console.log("Nenhum job concluído com arquivo no Drive.");
    return;
  }

  console.log(`Encontrados ${jobs.length} job(s) para processar.\n`);

  let totalUpdated = 0;
  let totalErrors = 0;

  for (const job of jobs) {
    try {
      console.log(`Job ${job.id} (${job.mes + 1}/${job.ano})...`);

      const { data: resultados, error: resErr } = await supabase
        .from("scr_resultados")
        .select("id, cnpj, nome")
        .eq("job_id", job.id);

      if (resErr || !resultados?.length) {
        console.log("  Sem resultados no banco. Pulando.");
        continue;
      }

      let buffer;
      try {
        buffer = await downloadFromDrive(job.drive_file_id, tokenRow.refresh_token);
      } catch (dlErr) {
        console.error("  Erro ao baixar Excel:", dlErr.message);
        totalErrors++;
        continue;
      }

      const excelRows = parseExcelToRows(buffer);
      if (excelRows.length === 0) {
        console.log("  Excel vazio ou sem dados. Pulando.");
        continue;
      }

      const excelMap = new Map();
      for (const r of excelRows) {
        const key = `${r.cnpj}|${r.nome ?? ""}`;
        excelMap.set(key, r);
      }

      let updated = 0;
      for (const res of resultados) {
        const key = `${res.cnpj}|${res.nome ?? ""}`;
        const excelRow = excelMap.get(key);
        if (!excelRow) continue;

        if (!DRY_RUN) {
          const { error: updErr } = await supabase
            .from("scr_resultados")
            .update({
              responsabilidade_total: excelRow.responsabilidade_total,
              total_vencido: excelRow.total_vencido,
              total_prejuizo: excelRow.total_prejuizo,
              carteira_a_vencer: excelRow.carteira_a_vencer,
            })
            .eq("id", res.id);

          if (updErr) {
            console.error(`  Erro ao atualizar id ${res.id}:`, updErr.message);
            totalErrors++;
            continue;
          }
        }
        updated++;
      }

      totalUpdated += updated;
      console.log(`  ${updated} registro(s) corrigido(s).`);
    } catch (err) {
      console.error(`  Erro:`, err.message);
      totalErrors++;
    }
  }

  console.log("\n---");
  if (DRY_RUN) {
    console.log(`Dry-run: ${totalUpdated} registro(s) seriam corrigidos.`);
  } else {
    console.log(`Total corrigido: ${totalUpdated} registro(s).`);
  }
  if (totalErrors > 0) {
    console.log(`Erros: ${totalErrors}`);
  }
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
