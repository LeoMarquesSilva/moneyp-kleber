"use client";

import { useState, useCallback } from "react";
import { JobProgressModal } from "@/components/JobProgressModal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Upload } from "lucide-react";

const MESES = [
  "jan.",
  "fev.",
  "mar.",
  "abr.",
  "mai.",
  "jun.",
  "jul.",
  "ago.",
  "set.",
  "out.",
  "nov.",
  "dez.",
];

export default function Home() {
  const [mes, setMes] = useState(() => {
    const d = new Date();
    const i = d.getMonth() - 1 < 0 ? 11 : d.getMonth() - 1;
    return i;
  });
  const [ano, setAno] = useState(() => {
    const d = new Date();
    return d.getMonth() - 1 < 0 ? d.getFullYear() - 1 : d.getFullYear();
  });
  const [cnpjsText, setCnpjsText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const parseCnpjs = useCallback((text: string) => {
    return text
      .split(/\n/)
      .map((l) => l.trim().replace(/\D/g, ""))
      .filter((l) => l.length > 0);
  }, []);

  const handleFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const t = typeof reader.result === "string" ? reader.result : "";
      setCnpjsText((prev) => (prev ? `${prev}\n${t}` : t));
    };
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cnpjs = parseCnpjs(cnpjsText);
    if (cnpjs.length === 0) {
      setError("Informe ao menos um CNPJ (um por linha ou envie um .txt).");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mes, ano, cnpjs }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Erro ao criar job");
      setJobId(data.id);
      setModalOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar job");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Nova consulta SCR
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Selecione o mês/ano e informe os CNPJs. O resultado será consolidado em Excel.
        </p>
      </div>

      <Card className="border-border shadow-card">
        <CardHeader>
          <CardTitle className="text-lg">Parâmetros da consulta</CardTitle>
          <CardDescription>Defina o período e a lista de CNPJs para consultar</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="mes" className="text-sm font-medium text-foreground">
                  Mês
                </label>
                <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
                  <SelectTrigger id="mes" className="w-full">
                    <SelectValue placeholder="Selecione o mês">
                      {MESES[mes]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {MESES.map((m, i) => (
                        <SelectItem key={m} value={String(i)}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label htmlFor="ano" className="text-sm font-medium text-foreground">
                  Ano
                </label>
                <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
                  <SelectTrigger id="ano" className="w-full">
                    <SelectValue placeholder="Selecione o ano" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {[ano - 2, ano - 1, ano, ano + 1].map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="cnpjs" className="text-sm font-medium text-foreground">
                CNPJs (um por linha)
              </label>
              <Textarea
                id="cnpjs"
                rows={6}
                value={cnpjsText}
                onChange={(e) => setCnpjsText(e.target.value)}
                placeholder="00.000.000/0001-00&#10;11.111.111/0001-11"
                className="resize-none"
              />
              <div className="flex items-center gap-3">
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept=".txt,text/plain"
                    onChange={handleFile}
                    className="sr-only"
                    aria-label="Enviar arquivo .txt com CNPJs"
                  />
                  <span className="inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-lg border border-input bg-background px-2.5 text-sm font-medium transition-colors hover:bg-muted hover:text-foreground">
                    <Upload className="h-4 w-4" />
                    Anexar .txt
                  </span>
                </label>
                <span className="text-xs text-muted-foreground">ou cole a lista acima</span>
              </div>
            </div>

            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" disabled={loading} className="w-full" size="lg">
              {loading ? "Criando job…" : "Consultar SCR"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {jobId && (
        <JobProgressModal jobId={jobId} open={modalOpen} onClose={() => setModalOpen(false)} />
      )}
    </div>
  );
}
