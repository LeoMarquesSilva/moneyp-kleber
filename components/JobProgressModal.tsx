"use client";

import { useEffect, useState, useCallback } from "react";
import { X, Download, Loader2, Clock, PlayCircle, FileSpreadsheet, CheckCircle2, AlertCircle } from "lucide-react";

type Job = {
  id: string;
  status: string;
  progress_current: number;
  progress_total: number;
  storage_path: string | null;
  drive_file_id?: string | null;
  error_message: string | null;
  created_at: string;
};

const STEPS = [
  { key: "queued", label: "Na fila", icon: Clock },
  { key: "running", label: "Processando", icon: PlayCircle },
  { key: "consolidating", label: "Consolidando", icon: FileSpreadsheet },
  { key: "completed", label: "Pronto", icon: CheckCircle2 },
] as const;

export function JobProgressModal({
  jobId,
  open,
  onClose,
}: {
  jobId: string;
  open: boolean;
  onClose: () => void;
}) {
  const [job, setJob] = useState<Job | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const fetchJob = useCallback(async () => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`, { cache: "no-store", headers: { "Cache-Control": "no-cache" } });
      if (!res.ok) return;
      const data = await res.json();
      setJob(data);
    } catch {
      // ignore
    }
  }, [jobId]);

  useEffect(() => {
    if (!open || !jobId) return;
    setJob(null);
    setElapsed(0);
    setDownloadError(null);
    fetchJob();
    const intervalMs = 1500;
    const t = setInterval(fetchJob, intervalMs);
    const onVisible = () => { fetchJob(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [open, jobId, fetchJob]);

  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [open, onClose]);

  const handleDownload = useCallback(async () => {
    if (!jobId || job?.status !== "completed") return;
    setDownloadError(null);
    setDownloading(true);
    try {
      const res = await fetch(`/api/jobs/${jobId}/download`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || "Falha ao baixar");
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition");
      let filename = "resultado_SCR.xlsx";
      if (disposition) {
        const match = /filename\*?=(?:UTF-8'')?"?([^";\n]+)"?/i.exec(disposition) || /filename="?([^";\n]+)"?/i.exec(disposition);
        if (match?.[1]) filename = match[1].trim();
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      setDownloadError(e instanceof Error ? e.message : "Erro ao preparar download.");
    } finally {
      setDownloading(false);
    }
  }, [jobId, job?.status]);

  if (!open) return null;

  const status = job?.status ?? "queued";
  const failed = status === "failed";
  const done = status === "completed";
  const currentStepIndex = failed ? -1 : STEPS.findIndex((s) => s.key === status);
  const progressPct =
    done ? 100 : failed ? 0 : status === "consolidating" ? 85 : status === "running" && job?.progress_total
      ? Math.round((20 + (60 * (job.progress_current || 0)) / job.progress_total))
      : status === "queued"
        ? 5
        : 20;

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}min ${sec}s` : `${sec}s`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div className="relative w-full max-w-lg rounded-2xl border border-zinc-700/80 bg-zinc-900/95 shadow-2xl shadow-black/50 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 pt-6 pb-4 border-b border-zinc-800">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold text-zinc-100 tracking-tight">
              Consulta SCR
            </h2>
            <p className="text-xs text-zinc-500 mt-1 font-mono">
              {jobId.slice(0, 8)}…
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-zinc-900 cursor-pointer transition-colors"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Step indicator */}
          <div className="flex items-center gap-0.5 sm:gap-1">
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              const isPast = !failed && (status === "completed" ? true : i < currentStepIndex);
              const isActive = !isPast && i === currentStepIndex && !failed;
              const isFailedEnd = failed && i === STEPS.length - 1;
              return (
                <div key={step.key} className="flex flex-1 items-center min-w-0">
                  <div
                    className={`
                      flex flex-1 items-center justify-center gap-1.5 sm:gap-2 rounded-lg py-2.5 px-1.5 sm:px-2 transition-all duration-300
                      ${isActive ? "bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/30" : ""}
                      ${isPast ? "text-emerald-500/90" : ""}
                      ${!isActive && !isPast && !isFailedEnd ? "text-zinc-500" : ""}
                      ${isFailedEnd ? "bg-red-500/10 text-red-400" : ""}
                    `}
                    title={step.label}
                  >
                    {isPast ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden />
                    ) : isFailedEnd ? (
                      <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden />
                    ) : (
                      <Icon className={`h-4 w-4 shrink-0 ${isActive && step.key !== "completed" ? "text-blue-400" : ""}`} aria-hidden />
                    )}
                    <span className="text-xs font-medium truncate hidden sm:inline">{step.label}</span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className="w-1 sm:w-2 h-0.5 bg-zinc-700 shrink-0 mx-0.5" aria-hidden />
                  )}
                </div>
              );
            })}
          </div>

          {/* Progress bar */}
          <div className="space-y-1.5">
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-blue-500 rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {job && (status === "running" || status === "consolidating") && (
              <p className="text-sm text-zinc-400">
                {status === "consolidating"
                  ? "Gerando planilha…"
                  : `${job.progress_current ?? 0} de ${job.progress_total ?? 0} CNPJs`}
              </p>
            )}
          </div>

          {/* Time & status */}
          <div className="flex items-center justify-between text-sm">
            <span className="text-zinc-500">Tempo: {formatTime(elapsed)}</span>
            {(status === "running" || status === "consolidating") && (
              <span className="flex items-center gap-1.5 text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin" />
                Aguarde…
              </span>
            )}
          </div>

          {failed && job?.error_message && (
            <div className="flex gap-3 rounded-xl bg-red-500/10 border border-red-500/20 p-4" role="alert">
              <AlertCircle className="h-5 w-5 shrink-0 text-red-400 mt-0.5" />
              <p className="text-sm text-red-200">{job.error_message}</p>
            </div>
          )}

          {done && downloadError && (
            <p className="text-sm text-red-400" role="alert">{downloadError}</p>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-zinc-800 flex items-center justify-end gap-3 bg-zinc-900/50">
          {!done && !failed && (
            <span className="flex items-center gap-2 text-sm text-zinc-500 mr-auto">
              <Loader2 className="h-4 w-4 animate-spin" />
              Processando no servidor…
            </span>
          )}
          {done && (
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-zinc-900 disabled:opacity-70 cursor-pointer transition-colors"
            >
              {downloading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparando download…
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Baixar resultado
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-zinc-600 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-zinc-800 hover:border-zinc-500 cursor-pointer transition-colors"
          >
            {done || failed ? "Fechar" : "Minimizar"}
          </button>
        </div>
      </div>
    </div>
  );
}
