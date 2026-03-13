"use client";

import { useEffect, useState, useMemo } from "react";
import {
  LayoutDashboard as DashboardIcon,
  Loader2,
  Building2,
  TrendingUp,
  AlertTriangle,
  Wallet,
  Calendar,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const MESES = [
  "jan.", "fev.", "mar.", "abr.", "mai.", "jun.",
  "jul.", "ago.", "set.", "out.", "nov.", "dez.",
];

type JobOption = {
  id: string;
  status: string;
  mes: number;
  ano: number;
  cnpjs_count: number;
  created_at: string;
};

type ResultadoRow = {
  id: string;
  job_id: string;
  cnpj: string;
  nome: string | null;
  responsabilidade_total: number | null;
  total_vencido: number | null;
  total_prejuizo: number | null;
  carteira_a_vencer: number | null;
};

function formatMoney(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatCnpj(cnpj: string): string {
  const d = String(cnpj).replace(/\D/g, "");
  if (d.length !== 14) return cnpj;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

export default function DashboardPage() {
  const [jobs, setJobs] = useState<JobOption[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [resultados, setResultados] = useState<ResultadoRow[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingResultados, setLoadingResultados] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/jobs");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setJobs(Array.isArray(data) ? data : []);
      } finally {
        if (!cancelled) setLoadingJobs(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!selectedJobId) {
      setResultados([]);
      return;
    }
    let cancelled = false;
    setLoadingResultados(true);
    fetch(`/api/jobs/${selectedJobId}/resultados`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled) setResultados(Array.isArray(data) ? data : []);
      })
      .catch(() => { if (!cancelled) setResultados([]); })
      .finally(() => { if (!cancelled) setLoadingResultados(false); });
    return () => { cancelled = true; };
  }, [selectedJobId]);

  const completedJobs = useMemo(
    () => jobs.filter((j) => j.status === "completed"),
    [jobs]
  );

  const totals = useMemo(() => {
    let resp = 0;
    let vencido = 0;
    let prejuizo = 0;
    let carteira = 0;
    for (const r of resultados) {
      if (r.responsabilidade_total != null) resp += Number(r.responsabilidade_total);
      if (r.total_vencido != null) vencido += Number(r.total_vencido);
      if (r.total_prejuizo != null) prejuizo += Number(r.total_prejuizo);
      if (r.carteira_a_vencer != null) carteira += Number(r.carteira_a_vencer);
    }
    return { responsabilidade_total: resp, total_vencido: vencido, total_prejuizo: prejuizo, carteira_a_vencer: carteira };
  }, [resultados]);

  const cnpjCount = useMemo(
    () => new Set(resultados.map((r) => r.cnpj)).size,
    [resultados]
  );

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto">
      <header>
        <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
          <DashboardIcon className="h-7 w-7 text-primary" aria-hidden />
          Dashboard SCR
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Visualize por consulta: perfis por nome e CNPJ, com totais de responsabilidade, vencido, prejuízo e carteira a vencer.
        </p>
      </header>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Consultas concluídas</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingJobs ? (
            <Skeleton className="h-10 w-full max-w-xs rounded-lg" />
          ) : (
            <Select
              value={selectedJobId ?? ""}
              onValueChange={(v) => setSelectedJobId(v || null)}
            >
              <SelectTrigger className="w-full max-w-md">
                <SelectValue placeholder="Selecione uma consulta (mês/ano)" />
              </SelectTrigger>
              <SelectContent>
                {completedJobs.length === 0 ? (
                  <SelectItem value="__empty__" disabled>
                    Nenhuma consulta concluída ainda
                  </SelectItem>
                ) : (
                  <>
                    <SelectItem value="">
                      Selecione uma consulta
                    </SelectItem>
                    {completedJobs.map((j) => (
                      <SelectItem key={j.id} value={j.id}>
                        {MESES[j.mes] ?? j.mes + 1} / {j.ano} — {j.cnpjs_count} CNPJ(s)
                      </SelectItem>
                    ))}
                  </>
                )}
              </SelectContent>
            </Select>
          )}
        </CardContent>
      </Card>

      {selectedJobId && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Contagem de CNPJ
                </CardTitle>
                <Building2 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {loadingResultados ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <span className="text-2xl font-semibold">{cnpjCount}</span>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Responsabilidade Total
                </CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {loadingResultados ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <span className="text-lg font-semibold tabular-nums">
                    {formatMoney(totals.responsabilidade_total)}
                  </span>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total Vencido
                </CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {loadingResultados ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <span className="text-lg font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                    {formatMoney(totals.total_vencido)}
                  </span>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total Prejuízo
                </CardTitle>
                <AlertTriangle className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {loadingResultados ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <span className="text-lg font-semibold tabular-nums text-destructive">
                    {formatMoney(totals.total_prejuizo)}
                  </span>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Carteira a vencer
                </CardTitle>
                <Wallet className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {loadingResultados ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <span className="text-lg font-semibold tabular-nums text-green-700 dark:text-green-400">
                    {formatMoney(totals.carteira_a_vencer)}
                  </span>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Resultados por perfil (Nome e CNPJ)</CardTitle>
              <p className="text-sm text-muted-foreground">
                Uma linha por perfil, segregado por nome e CNPJ.
              </p>
            </CardHeader>
            <CardContent className="p-0 md:px-4 md:pb-4">
              {loadingResultados ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : resultados.length === 0 ? (
                <p className="p-6 text-center text-muted-foreground text-sm">
                  Nenhum dado salvo para esta consulta. Execute uma consulta e aguarde a conclusão para que os dados apareçam aqui.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/50">
                        <th className="text-left font-medium p-3">Nome</th>
                        <th className="text-left font-medium p-3">CNPJ</th>
                        <th className="text-right font-medium p-3">Responsabilidade Total</th>
                        <th className="text-right font-medium p-3">Total Vencido</th>
                        <th className="text-right font-medium p-3">Total Prejuízo</th>
                        <th className="text-right font-medium p-3">Carteira a vencer</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resultados.map((r) => (
                        <tr
                          key={r.id}
                          className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors"
                        >
                          <td className="p-3 text-foreground">
                            {r.nome || "—"}
                          </td>
                          <td className="p-3 font-mono text-muted-foreground">
                            {formatCnpj(r.cnpj)}
                          </td>
                          <td className="p-3 text-right tabular-nums">
                            {formatMoney(r.responsabilidade_total)}
                          </td>
                          <td className="p-3 text-right tabular-nums text-amber-700 dark:text-amber-400">
                            {formatMoney(r.total_vencido)}
                          </td>
                          <td className="p-3 text-right tabular-nums text-destructive">
                            {formatMoney(r.total_prejuizo)}
                          </td>
                          <td className="p-3 text-right tabular-nums text-green-700 dark:text-green-400">
                            {formatMoney(r.carteira_a_vencer)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {!selectedJobId && !loadingJobs && completedJobs.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Selecione uma consulta acima para ver o dashboard.
        </p>
      )}
    </div>
  );
}
