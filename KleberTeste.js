import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import XLSX from 'xlsx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ─────────────────────────────────────────────
// CONFIGURAÇÕES
// ─────────────────────────────────────────────
const config = {
  baseUrl: 'https://estruturadas.multiplo.moneyp.com.br/partner/botucatu',
  usuario: 'ricardo@federalinvest.com.br',
  senha:   'Ric0423@Andr',
  headless: false,
  cnpjsFile:   path.resolve(__dirname, 'cnpjs.txt'),
  downloadDir: path.resolve(__dirname, 'downloads'),
  outputFile:  path.resolve(__dirname, 'resultado_SCR.xlsx'),
};

const MESES = ['jan.','fev.','mar.','abr.','mai.','jun.','jul.','ago.','set.','out.','nov.','dez.'];

// ─────────────────────────────────────────────
// SELEÇÃO INTERATIVA DO MÊS NO TERMINAL
// ─────────────────────────────────────────────
function perguntarMes() {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

    const hoje = new Date();
    const mesAnteriorIdx = hoje.getMonth() - 1 < 0 ? 11 : hoje.getMonth() - 1;
    const anoAnterior    = hoje.getMonth() - 1 < 0 ? hoje.getFullYear() - 1 : hoje.getFullYear();

    console.log('\n╔══════════════════════════════════╗');
    console.log('║     SELECIONE O MÊS DE CONSULTA  ║');
    console.log('╚══════════════════════════════════╝\n');

    MESES.forEach((m, i) => {
      const marcador = i === mesAnteriorIdx ? ' ◄ padrão' : '';
      console.log(`  [${String(i + 1).padStart(2, '0')}] ${m}${marcador}`);
    });

    console.log('');
    rl.question(`Digite o número do mês [Enter = padrão: ${MESES[mesAnteriorIdx]}]: `, (resposta) => {
      rl.close();

      const trimmed = resposta.trim();

      if (trimmed === '') {
        console.log(`\n✅ Mês selecionado: ${MESES[mesAnteriorIdx]} / ${anoAnterior}`);
        resolve({ label: MESES[mesAnteriorIdx], mes: mesAnteriorIdx, ano: anoAnterior });
        return;
      }

      const num = parseInt(trimmed);
      if (isNaN(num) || num < 1 || num > 12) {
        console.error('❌ Opção inválida. Encerrando.');
        process.exit(1);
      }

      const mesIdx = num - 1;
      const anoEscolhido = mesIdx > hoje.getMonth() ? hoje.getFullYear() - 1 : hoje.getFullYear();

      console.log(`\n✅ Mês selecionado: ${MESES[mesIdx]} / ${anoEscolhido}`);
      resolve({ label: MESES[mesIdx], mes: mesIdx, ano: anoEscolhido });
    });
  });
}

// ─────────────────────────────────────────────
// LIMPAR PASTA DE DOWNLOADS
// ─────────────────────────────────────────────
function limparDownloads() {
  console.log(`\n🗑️  Limpando pasta de downloads: ${config.downloadDir}`);
  if (fs.existsSync(config.downloadDir)) {
    const arquivos = fs.readdirSync(config.downloadDir);
    for (const arquivo of arquivos) {
      fs.rmSync(path.join(config.downloadDir, arquivo), { force: true });
    }
    console.log(`   ✅ ${arquivos.length} arquivo(s) removido(s).`);
  } else {
    fs.mkdirSync(config.downloadDir, { recursive: true });
    console.log(`   📁 Pasta criada.`);
  }
}

// ─────────────────────────────────────────────
// UTILITÁRIOS
// ─────────────────────────────────────────────
function lerCNPJs() {
  if (!fs.existsSync(config.cnpjsFile)) {
    console.error(`❌ Arquivo não encontrado: ${config.cnpjsFile}`);
    process.exit(1);
  }
  return fs
    .readFileSync(config.cnpjsFile, 'utf-8')
    .split('\n')
    .map(l => l.trim().replace(/\D/g, ''))
    .filter(l => l.length > 0);
}

// ─────────────────────────────────────────────
// CONSOLIDAÇÃO DOS CSVs
// ─────────────────────────────────────────────
function consolidarCSVs() {
  console.log(`\n📂 Lendo CSVs de: ${config.downloadDir}`);
  const arquivos = fs.readdirSync(config.downloadDir).filter(f => f.endsWith('.csv'));

  if (arquivos.length === 0) {
    console.warn('⚠️  Nenhum CSV encontrado para consolidar.');
    return;
  }

  console.log(`   📄 ${arquivos.length} arquivo(s): ${arquivos.join(', ')}`);

  let todasLinhas = [];
  let cabecalhoAdicionado = false;

  for (const arquivo of arquivos) {
    const filePath = path.join(config.downloadDir, arquivo);
    console.log(`   🔄 Processando: ${arquivo}`);

    const buffer = fs.readFileSync(filePath);

    let conteudo;
    if (buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
      conteudo = buffer.slice(3).toString('utf-8');
    } else {
      conteudo = buffer.toString('latin1');
    }

    console.log(`      🔍 Prévia: ${conteudo.substring(0, 300).replace(/\n/g, '↵').replace(/\r/g, '↩')}`);

    const primeiraLinha = conteudo.split(/\r?\n/)[0];
    const separador = primeiraLinha.includes(';') ? ';' : ',';

    const linhas = conteudo
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(l => l.length > 0);

    console.log(`      ✔ ${linhas.length} linha(s) | separador: "${separador}"`);

    if (linhas.length === 0) {
      console.warn(`      ⚠️  Arquivo vazio, pulando.`);
      continue;
    }

    if (!cabecalhoAdicionado) {
      todasLinhas.push(['CNPJ_CONSULTADO', ...linhas[0].split(separador)]);
      cabecalhoAdicionado = true;
    }

    const cnpj = path.basename(arquivo, '.csv');
    for (let i = 1; i < linhas.length; i++) {
      todasLinhas.push([cnpj, ...linhas[i].split(separador)]);
    }
  }

  if (todasLinhas.length <= 1) {
    console.warn('⚠️  Nenhum dado para consolidar além do cabeçalho.');
    return;
  }

  console.log(`\n   📊 Total de linhas: ${todasLinhas.length}`);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(todasLinhas);
  XLSX.utils.book_append_sheet(wb, ws, 'SCR Consolidado');
  XLSX.writeFile(wb, config.outputFile);
  console.log(`✅ Excel salvo em: ${config.outputFile}`);
}

// ─────────────────────────────────────────────
// SELEÇÃO DO MÊS NO DATEPICKER
// ─────────────────────────────────────────────
async function selecionarMes(page, mesSelecionado) {
  const { label, ano } = mesSelecionado;
  console.log(`   📅 Selecionando mês: ${label} / ${ano}`);

  await page.click('input[data-cy="text-date"]');
  await page.waitForTimeout(800);

  const headerBtn = page.locator('.v-date-picker-header__value button');
  const anoVisivel = parseInt(await headerBtn.textContent());

  if (anoVisivel !== ano) {
    console.log(`   🔄 Navegando para o ano ${ano}...`);
    await page.click('.v-date-picker-header button[aria-label="Ano anterior"]');
    await page.waitForTimeout(500);
  }

  const btnMes = page.locator(
    `.v-date-picker-table--month button:not([disabled]) .v-btn__content`
  ).filter({ hasText: new RegExp(`^${label}$`) });

  const count = await btnMes.count();
  console.log(`   🔎 Botões encontrados para "${label}": ${count}`);

  if (count > 0) {
    await btnMes.first().locator('..').click();
    console.log(`   ✅ Mês "${label}" selecionado.`);
  } else {
    throw new Error(`Mês "${label}" não encontrado ou está desabilitado no datepicker.`);
  }

  // Fecha o datepicker clicando fora
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}

// ─────────────────────────────────────────────
// FECHAR RESULTADO ANTERIOR (card de resultado)
// ─────────────────────────────────────────────
async function fecharResultadoAnterior(page) {
  // Verifica se existe um botão de fechar/limpar o resultado
  const seletoresFechar = [
    'button[data-cy="fechar"]',
    'button[data-cy="limpar"]',
    'button[data-cy="nova-consulta"]',
    'button[aria-label="Fechar"]',
    '.v-card__title button',
  ];

  for (const sel of seletoresFechar) {
    const btn = page.locator(sel).first();
    const visivel = await btn.isVisible().catch(() => false);
    if (visivel) {
      console.log(`   🔄 Fechando resultado anterior via: ${sel}`);
      await btn.click();
      await page.waitForTimeout(500);
      return;
    }
  }

  // Se não achou botão de fechar, pressiona Escape para fechar qualquer overlay
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
}

// ─────────────────────────────────────────────
// CLICAR CONSULTAR — robusto para 1ª e Nª vez
// ─────────────────────────────────────────────
async function clicarConsultar(page) {
  const seletor = 'button[data-cy="consultar"]';

  // Garante que não há overlay/ripple ativo antes de clicar
  await page.waitForFunction(() => {
    const overlays = document.querySelectorAll('.v-overlay--active, .v-dialog--active');
    return overlays.length === 0;
  }, { timeout: 5000 }).catch(() => {
    console.warn('   ⚠️  Overlay ainda ativo, tentando mesmo assim...');
  });

  await page.waitForSelector(seletor, { state: 'attached', timeout: 10000 });
  await page.waitForTimeout(400);

  // Foca no campo CNPJ primeiro para garantir que nenhum overlay está ativo
  await page.locator('input[data-cy="CPF / CNPJ"]').focus();
  await page.waitForTimeout(200);

  // Estratégia 1: Tab até o botão + Enter (mais confiável no Vuetify)
  try {
    console.log(`   🖱️  Estratégia 1: focus direto + Enter`);
    await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      if (btn) btn.focus();
    }, seletor);
    await page.waitForTimeout(200);
    await page.keyboard.press('Enter');
    console.log(`   ✅ Clicou (estratégia 1 - Enter)`);
    return;
  } catch (e) {
    console.warn(`   ⚠️  Estratégia 1 falhou: ${e.message}`);
  }

  // Estratégia 2: click com position explícita no centro do botão
  try {
    console.log(`   🖱️  Estratégia 2: click no centro do botão`);
    const btnBox = await page.locator(seletor).boundingBox();
    if (btnBox) {
      await page.mouse.click(
        btnBox.x + btnBox.width / 2,
        btnBox.y + btnBox.height / 2
      );
      console.log(`   ✅ Clicou (estratégia 2 - mouse.click)`);
      return;
    }
  } catch (e) {
    console.warn(`   ⚠️  Estratégia 2 falhou: ${e.message}`);
  }

  // Estratégia 3: dispatchEvent via evaluate
  try {
    console.log(`   🖱️  Estratégia 3: dispatchEvent`);
    await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      if (btn) btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    }, seletor);
    console.log(`   ✅ Clicou (estratégia 3 - dispatchEvent)`);
    return;
  } catch (e) {
    console.warn(`   ⚠️  Estratégia 3 falhou: ${e.message}`);
  }

  throw new Error('Todas as estratégias de clique falharam no botão Consultar.');
}

// ─────────────────────────────────────────────
// DOWNLOAD DO CSV
// ─────────────────────────────────────────────
async function baixarCSV(page, cnpj) {
  console.log(`   📥 Clicando em exportar CSV...`);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click('button[data-cy="exportarCSV"]'),
  ]);

  const destino = path.join(config.downloadDir, `${cnpj}.csv`);
  await download.saveAs(destino);
  console.log(`   ✅ CSV salvo: ${destino}`);
}

// ─────────────────────────────────────────────
// CONSULTA DE UM CNPJ
// ─────────────────────────────────────────────
async function consultarCNPJ(page, cnpj, mesSelecionado, isFirst) {
  console.log(`\n🔍 Consultando CNPJ: ${cnpj}`);

  // A partir do 2º CNPJ, fecha o resultado anterior
  if (!isFirst) {
    console.log(`   🔄 Fechando resultado anterior...`);
    await fecharResultadoAnterior(page);
    await page.waitForTimeout(500);
  }

  await selecionarMes(page, mesSelecionado);

  console.log(`   ✏️  Preenchendo CNPJ...`);
  const campoCNPJ = page.locator('input[data-cy="CPF / CNPJ"]');
  await campoCNPJ.click({ clickCount: 3 });
  await campoCNPJ.fill('');
  await campoCNPJ.type(cnpj, { delay: 50 });

  // Aguarda o campo ter o valor correto
  await page.waitForFunction(
    ({ sel, val }) => {
      const el = document.querySelector(sel);
      return el && el.value.replace(/\D/g, '') === val;
    },
    { sel: 'input[data-cy="CPF / CNPJ"]', val: cnpj },
    { timeout: 5000 }
  ).catch(() => console.warn('   ⚠️  Timeout aguardando valor do campo CNPJ'));

  await page.waitForTimeout(500);

  await clicarConsultar(page);

  console.log(`   ⏳ Aguardando resultado...`);
  await page.waitForSelector('.v-card__title.text-h5', { timeout: 30000 });
  console.log(`   ✅ Resultado carregado.`);

  await page.waitForTimeout(500);
  await baixarCSV(page, cnpj);
}

// ─────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────
async function main() {
  limparDownloads();

  const mesSelecionado = await perguntarMes();

  const cnpjs = lerCNPJs();
  console.log(`\n📋 ${cnpjs.length} CNPJ(s) carregado(s)`);

  console.log('\n1️⃣  Abrindo navegador...');
  const browser = await chromium.launch({ headless: config.headless });
  const context = await browser.newContext({
    viewport: { width: 1600, height: 950 },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(0);
  page.setDefaultNavigationTimeout(0);

  console.log('2️⃣  Acessando o sistema...');
  await page.goto(config.baseUrl, { waitUntil: 'domcontentloaded', timeout: 0 });

  console.log('3️⃣  Aguardando campo de e-mail...');
  await page.waitForSelector('input[data-cy="E-mail"]', { timeout: 30000 });

  console.log('4️⃣  Preenchendo credenciais...');
  await page.fill('input[data-cy="E-mail"]', config.usuario);
  await page.fill('input[data-cy="Senha"]',  config.senha);

  console.log('5️⃣  Clicando em Entrar...');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 0 }).catch(() => {}),
    page.click('button[type="submit"].primary'),
  ]);
  console.log('✅  Login concluído.');

  console.log('6️⃣  Acessando "Base de Consultas"...');
  await page.waitForSelector('a[href="/base-consultas"]', { timeout: 30000 });
  await page.click('a[href="/base-consultas"][data-cy="menulist-group"]');
  await page.waitForTimeout(1500);
  console.log('✅  Página carregada.');

  const erros = [];

  for (let i = 0; i < cnpjs.length; i++) {
    const cnpj = cnpjs[i];
    console.log(`\n[${i + 1}/${cnpjs.length}] ──────────────────────────`);
    try {
      await consultarCNPJ(page, cnpj, mesSelecionado, i === 0);
    } catch (err) {
      console.error(`   ❌ Erro no CNPJ ${cnpj}: ${err.message}`);
      erros.push(cnpj);
    }
    await page.waitForTimeout(1000);
  }

  console.log('\n📊 Consolidando CSVs em Excel...');
  consolidarCSVs();

  console.log('\n─────────────────────────────────────');
  console.log(`✅ Concluídos: ${cnpjs.length - erros.length}/${cnpjs.length}`);
  if (erros.length > 0) {
    console.warn(`⚠️  CNPJs com erro: ${erros.join(', ')}`);
  }

  console.log('\n7️⃣  Fechando navegador...');
  await browser.close();
  console.log('🎉 Finalizado!');
}

main().catch(err => {
  console.error('💥 Erro fatal:', err);
  process.exit(1);
});