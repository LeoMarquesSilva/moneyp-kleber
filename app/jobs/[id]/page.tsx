"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Download, Loader2, ArrowLeft } from "lucide-react";

const MESES = ["jan.","fev.","mar.","abr.","mai.","jun.","jul.","ago.","set.","out.","nov.","dez."];

type Job = {
  id: string;
  status: string;
  mes: number;
  ano: number;
  cnpjs_count: number;
  progress_current: number;
  progress_total: number;
  storage_path: string | null;
  drive_file_id: string | null;
  error_message: string | null;
  created_at: string;
};

export default function JobDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/jobs/${id}`);
        if (!res.ok) {
          if (!cancelled) setJob(null);
          return;
        }
        const data = await res.json();
        if (!cancelled) setJob(data);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    if (!job || job.status === "completed" || job.status === "failed") return;
    const t = setInterval(async () => {
      const res = await fetch(`/api/jobs/${id}`);
      if (!res.ok) return;
      const data = await res.json();
      setJob(data);
    }, 2500);
    return () => clearInterval(t);
  }, [id, job?.status]);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 flex items-center justify-center gap-2 text-zinc-500">
        <Loader2 className="h-6 w-6 animate-spin" />
        Carregando…
      </div>
    );
  }

  if (!job) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <p className="text-zinc-500">Job não encontrado.</p>
        <Link href="/jobs" className="mt-4 inline-block text-blue-400 hover:underline cursor-pointer">
          Voltar ao histórico
        </Link>
      </div>
    );
  }

  const done = job.status === "completed";
  const failed = job.status === "failed";

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200 cursor-pointer mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Histórico
      </Link>

      <h1 className="text-xl font-semibold text-zinc-100">Consulta SCR</h1>
      <p className="mt-1 text-sm text-zinc-500">
        {MESES[job.mes] ?? job.mes + 1} / {job.ano} · {job.cnpjs_count} CNPJ(s)
      </p>

      <div className="mt-6 rounded-xl border border-zinc-700 bg-zinc-900/50 p-6 space-y-4">
        <p className="text-sm">
          <span className="text-zinc-500">Status:</span>{" "}
          <span className="font-medium text-zinc-200">{job.status}</span>
        </p>
        {(job.status === "running" || job.status === "consolidating") && (
          <>
            <p className="text-sm text-zinc-400">
              {job.progress_current} de {job.progress_total} CNPJs
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{
                  width: job.progress_total
                    ? `${(100 * job.progress_current) / job.progress_total}%`
                    : "0%",
                }}
              />
            </div>
            <p className="flex items-center gap-2 text-sm text-zinc-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Aguarde o processamento…
            </p>
          </>
        )}
        {failed && job.error_message && (
          <p className="text-sm text-red-400" role="alert">
            {job.error_message}
          </p>
        )}
        {done && (job.storage_path || job.drive_file_id) && (
          <a
            href={`/api/jobs/${job.id}/download`}
            download="resultado_SCR.xlsx"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Baixar resultado_SCR.xlsx
          </a>
        )}
      </div>
    </div>
  );
}
