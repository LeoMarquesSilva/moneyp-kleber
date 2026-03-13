"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Download,
  Loader2,
  Clock,
  PlayCircle,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
      const res = await fetch(`/api/jobs/${jobId}`, {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" },
      });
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
    const onVisible = () => {
      fetchJob();
    };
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
        const match =
          /filename\*?=(?:UTF-8'')?"?([^";\n]+)"?/i.exec(disposition) ||
          /filename="?([^";\n]+)"?/i.exec(disposition);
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

  const status = job?.status ?? "queued";
  const failed = status === "failed";
  const done = status === "completed";
  const currentStepIndex = failed ? -1 : STEPS.findIndex((s) => s.key === status);
  const progressPct =
    done
      ? 100
      : failed
        ? 0
        : status === "consolidating"
          ? 85
          : status === "running" && job?.progress_total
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
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg gap-0 p-0 sm:max-w-lg" showCloseButton={true}>
        <DialogHeader className="border-b border-border px-6 py-4 pr-12">
          <DialogTitle className="text-lg">Consulta SCR</DialogTitle>
          <p className="mt-1 text-xs font-mono text-muted-foreground">{jobId.slice(0, 8)}…</p>
        </DialogHeader>

        <div className="space-y-5 px-6 py-5">
          {/* Step indicator */}
          <div className="flex items-center gap-0.5 sm:gap-1">
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              const isPast = !failed && (status === "completed" ? true : i < currentStepIndex);
              const isActive = !isPast && i === currentStepIndex && !failed;
              const isFailedEnd = failed && i === STEPS.length - 1;
              return (
                <div key={step.key} className="flex min-w-0 flex-1 items-center">
                  <div
                    className={cn(
                      "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2.5 transition-all duration-300 sm:gap-2 sm:px-2",
                      isActive && "bg-primary/15 text-primary ring-1 ring-primary/30",
                      isPast && "text-emerald-600",
                      !isActive && !isPast && !isFailedEnd && "text-muted-foreground",
                      isFailedEnd && "bg-destructive/10 text-destructive"
                    )}
                    title={step.label}
                  >
                    {isPast ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                    ) : isFailedEnd ? (
                      <AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden />
                    ) : (
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive && step.key !== "completed" && "text-primary"
                        )}
                        aria-hidden
                      />
                    )}
                    <span className="hidden truncate text-xs font-medium sm:inline">{step.label}</span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className="mx-0.5 h-0.5 w-1 shrink-0 bg-border sm:w-2" aria-hidden />
                  )}
                </div>
              );
            })}
          </div>

          {/* Progress bar */}
          <div className="space-y-1.5">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {job && (status === "running" || status === "consolidating") && (
              <p className="text-sm text-muted-foreground">
                {status === "consolidating"
                  ? "Gerando planilha…"
                  : `${job.progress_current ?? 0} de ${job.progress_total ?? 0} CNPJs`}
              </p>
            )}
          </div>

          {/* Time & status */}
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Tempo: {formatTime(elapsed)}</span>
            {(status === "running" || status === "consolidating") && (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Aguarde…
              </span>
            )}
          </div>

          {failed && job?.error_message && (
            <div
              className="flex gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-4"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
              <p className="text-sm text-destructive">{job.error_message}</p>
            </div>
          )}

          {done && downloadError && (
            <p className="text-sm text-destructive" role="alert">
              {downloadError}
            </p>
          )}
        </div>

        <DialogFooter className="flex-row flex-wrap gap-3 border-t border-border bg-muted/30 px-6 py-4">
          {!done && !failed && (
            <span className="mr-auto flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Processando no servidor…
            </span>
          )}
          {done && (
            <Button onClick={handleDownload} disabled={downloading}>
              {downloading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Preparando download…
                </>
              ) : (
                <>
                  <Download className="mr-2 h-4 w-4" />
                  Baixar resultado
                </>
              )}
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            {done || failed ? "Fechar" : "Minimizar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
