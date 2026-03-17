/**
 * Runner SCR: login no sistema externo, consulta cada CNPJ, baixa CSVs e consolida em Excel.
 * Usa process.env: SCR_BASE_URL, SCR_USER, SCR_PASSWORD.
 */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import XLSX from "xlsx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MESES = ["jan.","fev.","mar.","abr.","mai.","jun.","jul.","ago.","set.","out.","nov.","dez."];

function getConfig(downloadDir, outputPath) {
  const baseUrl = process.env.SCR_BASE_URL || "https://estruturadas.multiplo.moneyp.com.br/partner/botucatu";
  const usuario = process.env.SCR_USER || "";
  const senha = process.env.SCR_PASSWORD || "";
  if (!usuario || !senha) throw new Error("SCR_USER e SCR_PASSWORD são obrigatórios no .env");
  return { baseUrl, usuario, senha, downloadDir, outputPath };
}

function limparDownloads(dir) {
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f), { force: true });
  } else {
    fs.mkdirSync(dir, { recursive: true });
  }
}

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
 * Antes removia todos os pontos, o que quebrava valores com ponto decimal.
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
    // Formato BR: 4.797.111,47 — remove pontos (milhar), troca vírgula (decimal)
    normalized = s.replace(/\./g, "").replace(",", ".");
  } else if (hasDot) {
    const parts = s.split(".");
    if (parts.length === 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
      // Um único ponto com dígitos dos dois lados: 4797111.47 (decimal americano)
      normalized = s;
    } else {
      // Vários pontos: 4.797.111 (milhares brasileiros, sem decimais)
      normalized = s.replace(/\./g, "");
    }
  } else {
    normalized = s;
  }
  const n = parseFloat(normalized);
  return Number.isNaN(n) ? null : n;
}

/**
 * Consolida CSVs em Excel e retorna os dados estruturados para gravar na tabela.
 * Retorna { outputPath, rows } onde rows = [{ cnpj, nome, responsabilidade_total, total_vencido, total_prejuizo, carteira_a_vencer }, ...]
 */
function consolidarCSVs(downloadDir, outputPath) {
  const arquivos = fs.readdirSync(downloadDir).filter((f) => f.endsWith(".csv"));
  if (arquivos.length === 0) throw new Error("Nenhum CSV para consolidar");

  let todasLinhas = [];
  let cabecalhoAdicionado = false;

  for (const arquivo of arquivos) {
    const filePath = path.join(downloadDir, arquivo);
    const buffer = fs.readFileSync(filePath);
    const conteudo =
      buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf
        ? buffer.slice(3).toString("utf-8")
        : buffer.toString("latin1");
    const primeiraLinha = conteudo.split(/\r?\n/)[0];
    const separador = primeiraLinha && primeiraLinha.includes(";") ? ";" : ",";
    const linhas = conteudo
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (linhas.length === 0) continue;
    if (!cabecalhoAdicionado) {
      todasLinhas.push(["CNPJ_CONSULTADO", ...linhas[0].split(separador)]);
      cabecalhoAdicionado = true;
    }
    const cnpj = path.basename(arquivo, ".csv");
    for (let i = 1; i < linhas.length; i++) {
      todasLinhas.push([cnpj, ...linhas[i].split(separador)]);
    }
  }

  if (todasLinhas.length <= 1) throw new Error("Nenhum dado para consolidar");
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(todasLinhas);
  XLSX.utils.book_append_sheet(wb, ws, "SCR Consolidado");
  XLSX.writeFile(wb, outputPath);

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
  return { outputPath, rows };
}

async function selecionarMes(page, mesSelecionado) {
  const { label, ano } = mesSelecionado;
  await page.click('input[data-cy="text-date"]');
  await page.waitForTimeout(800);
  const headerBtn = page.locator(".v-date-picker-header__value button");
  const anoVisivel = parseInt(await headerBtn.textContent(), 10);
  if (anoVisivel !== ano) {
    await page.click('.v-date-picker-header button[aria-label="Ano anterior"]');
    await page.waitForTimeout(500);
  }
  const btnMes = page
    .locator(".v-date-picker-table--month button:not([disabled]) .v-btn__content")
    .filter({ hasText: new RegExp(`^${label}$`) });
  const count = await btnMes.count();
  if (count > 0) await btnMes.first().locator("..").click();
  else throw new Error(`Mês "${label}" não encontrado no datepicker`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
}

async function fecharResultadoAnterior(page) {
  const seletores = [
    'button[data-cy="fechar"]',
    'button[data-cy="limpar"]',
    'button[data-cy="nova-consulta"]',
    'button[aria-label="Fechar"]',
    ".v-card__title button",
  ];
  for (const sel of seletores) {
    const btn = page.locator(sel).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(500);
      return;
    }
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
}

async function clicarConsultar(page) {
  const seletor = 'button[data-cy="consultar"]';
  await page.waitForSelector(seletor, { state: "attached", timeout: 10000 });
  await page.waitForTimeout(400);
  await page.locator('input[data-cy="CPF / CNPJ"]').focus();
  await page.waitForTimeout(200);
  try {
    await page.evaluate((s) => document.querySelector(s)?.focus(), seletor);
    await page.waitForTimeout(200);
    await page.keyboard.press("Enter");
    return;
  } catch {}
  try {
    const box = await page.locator(seletor).boundingBox();
    if (box)
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    return;
  } catch {}
  await page.evaluate((s) => {
    const btn = document.querySelector(s);
    if (btn) btn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  }, seletor);
}

async function baixarCSV(page, cnpj, downloadDir) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.click('button[data-cy="exportarCSV"]'),
  ]);
  await download.saveAs(path.join(downloadDir, `${cnpj}.csv`));
}

async function consultarCNPJ(page, cnpj, mesSelecionado, isFirst, downloadDir) {
  if (!isFirst) {
    await fecharResultadoAnterior(page);
    await page.waitForTimeout(500);
  }
  await selecionarMes(page, mesSelecionado);
  const campoCNPJ = page.locator('input[data-cy="CPF / CNPJ"]');
  await campoCNPJ.click({ clickCount: 3 });
  await campoCNPJ.fill("");
  await campoCNPJ.type(cnpj, { delay: 50 });
  await page.waitForTimeout(500);
  await clicarConsultar(page);
  await page.waitForSelector(".v-card__title.text-h5", { timeout: 30000 });
  await page.waitForTimeout(500);
  await baixarCSV(page, cnpj, downloadDir);
}

/**
 * Executa o fluxo completo para um job.
 * @param {{ mes: number, ano: number, cnpjs: string[] }} params
 * @param {string} downloadDir - pasta temporária para CSVs
 * @param {string} outputPath - caminho do Excel de saída
 * @param {(current: number, total: number, status?: string) => Promise<void>} onProgress - callback para atualizar progresso
 */
export async function run(params, downloadDir, outputPath, onProgress) {
  const { mes, ano, cnpjs } = params;
  const config = getConfig(downloadDir, outputPath);
  const mesSelecionado = { label: MESES[mes], mes, ano };

  limparDownloads(downloadDir);

  console.log("[Runner] Abrindo navegador...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1600, height: 950 },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(0);
  page.setDefaultNavigationTimeout(0);

  try {
    console.log("[Runner] Acessando", config.baseUrl, "...");
    await page.goto(config.baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
    console.log("[Runner] Aguardando formulário de login...");
    await page.waitForSelector('input[data-cy="E-mail"]', { timeout: 30000 });
    console.log("[Runner] Fazendo login...");
    await page.fill('input[data-cy="E-mail"]', config.usuario);
    await page.fill('input[data-cy="Senha"]', config.senha);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}),
      page.click("button[type=\"submit\"].primary"),
    ]);
    console.log("[Runner] Aguardando menu Base de Consultas...");
    await page.waitForSelector('a[href="/base-consultas"]', { timeout: 30000 });
    await page.click('a[href="/base-consultas"][data-cy="menulist-group"]');
    await page.waitForTimeout(1500);
    console.log("[Runner] Página Base de Consultas carregada. Iniciando consultas...");

    for (let i = 0; i < cnpjs.length; i++) {
      console.log("[Runner] CNPJ", i + 1, "/", cnpjs.length, ":", cnpjs[i]);
      await consultarCNPJ(page, cnpjs[i], mesSelecionado, i === 0, downloadDir);
      console.log("[Runner] CNPJ", i + 1, "/", cnpjs.length, "concluído.");
      if (onProgress) await onProgress(i + 1, cnpjs.length, "running");
      await page.waitForTimeout(1000);
    }

    console.log("[Runner] Consolidando CSVs em Excel...");
    if (onProgress) await onProgress(cnpjs.length, cnpjs.length, "consolidating");
    const result = consolidarCSVs(downloadDir, outputPath);
    console.log("[Runner] Concluído. Linhas para tabela:", result.rows.length);
    return { outputPath: result.outputPath, rows: result.rows };
  } finally {
    await browser.close();
  }
}
