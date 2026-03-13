# SCR Consulta — SaaS

Frontend Next.js + React para consultas SCR por CNPJ e mês, com resultado consolidado em Excel. Dados e arquivos no Supabase; automação via worker Playwright.

## Pré-requisitos

- Node.js 18+
- Conta Supabase (projeto já configurado)
- Credenciais do sistema externo SCR (e-mail e senha)

## Configuração

1. **Variáveis de ambiente**

   Copie `.env.example` para `.env` e preencha:

   - `NEXT_PUBLIC_SUPABASE_URL` — URL do projeto (ex.: `https://xxx.supabase.co`)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` ou `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` — chave anônima
   - `SUPABASE_SERVICE_ROLE_KEY` — chave service role (Dashboard → Settings → API)
   - `SCR_BASE_URL` — (opcional) URL do sistema SCR
   - `SCR_USER` e `SCR_PASSWORD` — credenciais do sistema externo
   - **Google Drive**: defina no .env apenas `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`. Depois, no sistema, vá em **Configurações** e clique em **Conectar Google Drive** para autorizar; o refresh token é salvo no Supabase. O Excel é salvo na pasta **SCR Resultados** no seu Drive.

2. **Tabela**

   A tabela `scr_jobs` já foi criada via migração (MCP). Se precisar recriar, use o SQL da migração `create_scr_jobs_table`.

## Desenvolvimento

```bash
npm install
```

- **App (frontend + API):**  
  `npm run dev`  
  Acesse http://localhost:3000

- **Worker (processa a fila):**  
  Em outro terminal: `npm run worker`  
  O worker consulta jobs com status `queued`, executa o Playwright, consolida o Excel e faz upload no **Google Drive** (pasta "SCR Resultados").

## Uso

1. Abra a aplicação e use **Nova consulta**.
2. Selecione mês/ano e informe os CNPJs (um por linha ou envie um .txt).
3. Clique em **Consultar SCR**. Um modal mostra o progresso.
4. Ao concluir, baixe o arquivo **resultado_SCR.xlsx**.
5. Em **Histórico** você vê os jobs e pode baixar resultados anteriores.

## Estrutura

- `app/` — Next.js App Router (layout com sidebar, páginas e API)
- `components/` — Sidebar, JobProgressModal
- `lib/supabase/` — Cliente browser e server (service role)
- `worker/` — Processo separado: runner Playwright (`runner.mjs`) e poller Supabase (`index.mjs`)

## Deploy

### Vercel (frontend + API)

1. Conecte o repositório [moneyp-kleber](https://github.com/LeoMarquesSilva/moneyp-kleber) no [Vercel](https://vercel.com).
2. Em **Settings → Environment Variables** configure:
   - `NEXT_PUBLIC_SUPABASE_URL` — URL do projeto Supabase
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (ou `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY`) — chave anônima
   - `SUPABASE_SERVICE_ROLE_KEY` — chave service role (para API server-side)
   - `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` — para integração Google Drive (opcional)
3. Deploy: o Vercel usa `npm run build` automaticamente (Next.js).

**Nota:** O worker (Playwright) não roda na Vercel. Rode o worker em outro serviço (Railway, Render, VPS) com as mesmas variáveis + `SCR_USER`, `SCR_PASSWORD`, `SCR_BASE_URL`.

### Worker (processamento SCR)

- Railway, Render ou VPS (Node + Playwright/Chromium). Variáveis: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SCR_USER`, `SCR_PASSWORD`, `SCR_BASE_URL`.
