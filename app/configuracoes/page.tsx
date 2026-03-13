"use client";

import { useEffect, useState } from "react";
import { CheckCircle, Cloud, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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
    return () => {
      cancelled = true;
    };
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
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Configurações</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Integrações para salvar e baixar resultados.
        </p>
      </div>

      {query.error && (
        <Card className="mb-6 border-destructive/50 bg-destructive/5">
          <CardContent className="pt-6">
            <p className="text-sm text-destructive">
              Erro:{" "}
              {query.error === "no_refresh_token"
                ? "Google não retornou refresh token. Revogue o acesso do app e tente novamente."
                : query.error}
            </p>
          </CardContent>
        </Card>
      )}
      {query.connected === "1" && (
        <Card className="mb-6 border-emerald-500/50 bg-emerald-500/5">
          <CardContent className="pt-6">
            <p className="text-sm text-emerald-700 dark:text-emerald-400">
              Google Drive conectado com sucesso. Os resultados serão salvos na pasta &quot;SCR
              Resultados&quot; no seu Drive.
            </p>
          </CardContent>
        </Card>
      )}

      <Card className="border-border shadow-card">
        <CardHeader>
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Cloud className="h-6 w-6 text-muted-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="text-lg">Google Drive</CardTitle>
              <CardDescription className="mt-1">
                Conecte sua conta para salvar os Excel na pasta &quot;SCR Resultados&quot; e permitir
                o download pelo sistema.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            {googleConnected === null ? (
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Verificando…
              </span>
            ) : googleConnected ? (
              <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-700">
                <CheckCircle className="mr-1 h-3.5 w-3.5" />
                Conectado
              </Badge>
            ) : (
              <Button onClick={handleConnectGoogle}>Conectar Google Drive</Button>
            )}
          </div>
        </CardContent>
      </Card>

      {redirectUri && (
        <Card className="mt-6 border-border">
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">
              GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no .env. No Google Cloud Console, adicione este
              redirect URI:
            </p>
            <code className="mt-2 block break-all rounded-lg bg-muted px-3 py-2 text-xs text-foreground">
              {redirectUri}
            </code>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
