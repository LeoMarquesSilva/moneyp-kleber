"use client";

import { useEffect, useState } from "react";
import { CheckCircle, Cloud, Loader2 } from "lucide-react";

export default function ConfiguracoesPage() {
  const [googleConnected, setGoogleConnected] = useState<boolean | null>(null);
  const [query, setQuery] = useState<{ connected?: string; error?: string }>({});
  const [redirectUri, setRedirectUri] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const res = await fetch("/api/integrations/google");
        const data = await res.json();
        if (!cancelled) setGoogleConnected(data.connected === true);
      } catch {
        if (!cancelled) setGoogleConnected(false);
      }
    }
    check();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    setQuery({
      connected: p.get("connected") ?? undefined,
      error: p.get("error") ?? undefined,
    });
    setRedirectUri(`${window.location.origin}/api/auth/google/callback`);
  }, []);

  const handleConnectGoogle = () => {
    window.location.href = "/api/auth/google";
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="text-xl font-semibold text-zinc-100 sm:text-2xl">
        Configurações
      </h1>
      <p className="mt-1 text-sm text-zinc-500">
        Integrações para salvar e baixar resultados.
      </p>

      {query.error && (
        <div className="mt-4 rounded-lg border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          Erro: {query.error === "no_refresh_token" ? "Google não retornou refresh token. Revogue o acesso do app e tente novamente." : query.error}
        </div>
      )}
      {query.connected === "1" && (
        <div className="mt-4 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400">
          Google Drive conectado com sucesso. Os resultados serão salvos na pasta &quot;SCR Resultados&quot; no seu Drive.
        </div>
      )}

      <section className="mt-8 rounded-xl border border-zinc-700 bg-zinc-900/50 p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-800">
            <Cloud className="h-5 w-5 text-zinc-400" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-medium text-zinc-200">Google Drive</h2>
            <p className="mt-1 text-sm text-zinc-500">
              Conecte sua conta para salvar os Excel na pasta &quot;SCR Resultados&quot; e permitir o download pelo sistema.
            </p>
            <div className="mt-4 flex items-center gap-3">
              {googleConnected === null ? (
                <span className="flex items-center gap-2 text-sm text-zinc-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verificando…
                </span>
              ) : googleConnected ? (
                <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">
                  <CheckCircle className="h-4 w-4" />
                  Conectado
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleConnectGoogle}
                  className="min-h-[44px] cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:ring-2 focus:ring-blue-500"
                >
                  Conectar Google Drive
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {redirectUri && (
        <p className="mt-6 text-xs text-zinc-500">
          GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no .env. No Google Cloud Console, adicione este redirect URI: <code className="block mt-1 break-all rounded bg-zinc-800 px-2 py-1 text-zinc-400">{redirectUri}</code>
        </p>
      )}
    </div>
  );
}
