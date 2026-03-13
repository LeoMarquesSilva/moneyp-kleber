"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Loader2, AlertCircle, CheckCircle } from "lucide-react";

const MESES = ["jan.","fev.","mar.","abr.","mai.","jun.","jul.","ago.","set.","out.","nov.","dez."];

type JobRow = {
  id: string;
  status: string;
  mes: number;
  ano: number;
  cnpjs_count: number;
  progress_current: number;
  progress_total: number;
  created_at: string;
  storage_path: string | null;
  drive_file_id: string | null;
};

export default function JobsPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/jobs");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setJobs(Array.isArray(data) ? data : []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  const statusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-400">
            <CheckCircle className="h-3.5 w-3.5" /> Concluído
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2 py-0.5 text-xs font-medium text-red-400">
            <AlertCircle className="h-3.5 w-3.5" /> Erro
          </span>
        );
      case "running":
      case "consolidating":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/20 px-2 py-0.5 text-xs font-medium text-blue-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Processando
          </span>
        );
      default:
        return (
          <span className="rounded-full bg-zinc-500/20 px-2 py-0.5 text-xs font-medium text-zinc-400">
            Em fila
          </span>
        );
    }
  };

  const formatDate = (s: string) => {
    try {
      const d = new Date(s);
      return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    } catch {
      return s;
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-xl font-semibold text-zinc-100 sm:text-2xl">
        Histórico de consultas
      </h1>
      <p className="mt-1 text-sm text-zinc-500">
        Lista dos últimos jobs de consulta SCR.
      </p>

      {loading ? (
        <div className="mt-8 flex items-center justify-center gap-2 text-zinc-500">
          <Loader2 className="h-5 w-5 animate-spin" />
          Carregando…
        </div>
      ) : jobs.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">Nenhum job ainda.</p>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900/50">
          <table className="min-w-full divide-y divide-zinc-700 text-left text-sm">
            <thead>
              <tr>
                <th className="px-4 py-3 font-medium text-zinc-400">Data</th>
                <th className="px-4 py-3 font-medium text-zinc-400">Mês/Ano</th>
                <th className="px-4 py-3 font-medium text-zinc-400">CNPJs</th>
                <th className="px-4 py-3 font-medium text-zinc-400">Status</th>
                <th className="px-4 py-3 font-medium text-zinc-400">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {jobs.map((j) => (
                <tr key={j.id} className="text-zinc-300">
                  <td className="px-4 py-3">{formatDate(j.created_at)}</td>
                  <td className="px-4 py-3">
                    {MESES[j.mes] ?? j.mes + 1} / {j.ano}
                  </td>
                  <td className="px-4 py-3">{j.cnpjs_count}</td>
                  <td className="px-4 py-3">{statusBadge(j.status)}</td>
                  <td className="px-4 py-3">
                    {j.status === "completed" && (j.storage_path || j.drive_file_id) ? (
                      <a
                        href={`/api/jobs/${j.id}/download`}
                        download="resultado_SCR.xlsx"
                        className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center gap-1 rounded-lg border border-zinc-600 px-3 py-2 text-zinc-300 hover:bg-zinc-800 hover:text-white focus:ring-2 focus:ring-blue-500"
                      >
                        <Download className="h-4 w-4" />
                        Baixar
                      </a>
                    ) : (
                      <Link
                        href={`/jobs/${j.id}`}
                        className="text-blue-400 hover:underline cursor-pointer"
                      >
                        Ver
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
