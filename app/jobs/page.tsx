"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Download,
  Loader2,
  AlertCircle,
  CheckCircle,
  Search,
  LayoutGrid,
  List,
  FileSpreadsheet,
  X,
  Trash2,
  MoreVertical,
  CheckSquare,
  Square,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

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

type FilterChip = { key: string; label: string };

export default function JobsPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dateSort, setDateSort] = useState<string>("recent");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [filterChips, setFilterChips] = useState<FilterChip[]>([]);
  const [deletingJob, setDeletingJob] = useState<JobRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);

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
    return () => {
      cancelled = true;
    };
  }, []);

  const removeChip = (key: string) => {
    setFilterChips((prev) => prev.filter((c) => c.key !== key));
    if (key.startsWith("status:")) setStatusFilter("all");
    if (key.startsWith("month:")) {
      // Reset month filter if we add it later
    }
  };

  const resetFilters = () => {
    setFilterChips([]);
    setStatusFilter("all");
    setSearch("");
  };

  const filteredJobs = useMemo(() => {
    let result = [...jobs];

    if (statusFilter === "completed") {
      result = result.filter((j) => j.status === "completed");
    } else if (statusFilter === "running") {
      result = result.filter((j) => j.status === "running" || j.status === "consolidating");
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (j) =>
          `${MESES[j.mes] ?? j.mes + 1} ${j.ano}`.toLowerCase().includes(q) ||
          String(j.cnpjs_count).includes(q) ||
          j.id.toLowerCase().includes(q)
      );
    }
    if (dateSort === "recent") {
      result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } else {
      result.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    }
    return result;
  }, [jobs, statusFilter, search, dateSort]);

  const statusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return (
          <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-700">
            <CheckCircle className="mr-1 h-3 w-3" /> Concluído
          </Badge>
        );
      case "failed":
        return (
          <Badge variant="secondary" className="bg-red-500/15 text-red-700">
            <AlertCircle className="mr-1 h-3 w-3" /> Erro
          </Badge>
        );
      case "running":
      case "consolidating":
        return (
          <Badge variant="secondary" className="bg-primary/15 text-primary">
            <Loader2 className="mr-1 h-3 w-3 animate-spin" /> Processando
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary" className="bg-muted text-muted-foreground">
            Em fila
          </Badge>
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

  const formatRelative = (s: string) => {
    try {
      const d = new Date(s);
      const now = new Date();
      const diff = now.getTime() - d.getTime();
      const mins = Math.floor(diff / 60000);
      const hours = Math.floor(diff / 3600000);
      const days = Math.floor(diff / 86400000);
      if (mins < 60) return `${mins}min atrás`;
      if (hours < 24) return `${hours}h atrás`;
      if (days < 7) return `${days}d atrás`;
      return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
    } catch {
      return s;
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(new Set(filteredJobs.map((j) => j.id)));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const handleDeleteJob = async () => {
    if (!deletingJob) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/jobs/${deletingJob.id}`, { method: "DELETE" });
      if (res.ok) {
        setJobs((prev) => prev.filter((j) => j.id !== deletingJob.id));
        setDeletingJob(null);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Erro ao excluir consulta.");
      }
    } catch {
      alert("Erro ao excluir consulta.");
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    setBulkDeleting(true);
    try {
      const res = await fetch("/api/jobs/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      if (res.ok) {
        setJobs((prev) => prev.filter((j) => !selectedIds.has(j.id)));
        setSelectedIds(new Set());
        setIsSelectMode(false);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Erro ao excluir consultas.");
      }
    } catch {
      alert("Erro ao excluir consultas.");
    } finally {
      setBulkDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Histórico de consultas
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Lista dos últimos jobs de consulta SCR.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={statusFilter} onValueChange={setStatusFilter} className="mb-4">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="all">Todos</TabsTrigger>
          <TabsTrigger value="completed">Concluídos</TabsTrigger>
          <TabsTrigger value="running">Em andamento</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        {filterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {filterChips.map((chip) => (
              <Badge
                key={chip.key}
                variant="secondary"
                className="cursor-pointer gap-1 pr-1 transition-colors hover:bg-primary/20"
                onClick={() => removeChip(chip.key)}
              >
                {chip.label}
                <X className="h-3 w-3" />
              </Badge>
            ))}
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset
            </Button>
          </div>
        )}
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
          <Select value={dateSort} onValueChange={(v) => v && setDateSort(v)}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Ordenar por" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="recent">Mais recentes</SelectItem>
                <SelectItem value="oldest">Mais antigos</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <div className="flex rounded-lg border border-input p-1">
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="icon-sm"
              onClick={() => setViewMode("grid")}
              aria-label="Visualização em grid"
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "list" ? "secondary" : "ghost"}
              size="icon-sm"
              onClick={() => setViewMode("list")}
              aria-label="Visualização em lista"
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
          <Button
            variant={isSelectMode ? "secondary" : "outline"}
            size="sm"
            onClick={() => {
              setIsSelectMode((p) => !p);
              if (isSelectMode) setSelectedIds(new Set());
            }}
          >
            {isSelectMode ? (
              <>
                <X className="mr-2 h-4 w-4" />
                Cancelar
              </>
            ) : (
              <>
                <CheckSquare className="mr-2 h-4 w-4" />
                Selecionar
              </>
            )}
          </Button>
        </div>
      </div>

      <p className="mb-4 text-sm text-muted-foreground">
        {filteredJobs.length} {filteredJobs.length === 1 ? "consulta" : "consultas"}
      </p>

      {loading ? (
        <div
          className={cn(
            "grid gap-4",
            viewMode === "grid"
              ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
              : "grid-cols-1"
          )}
        >
          {[1, 2, 3].map((i) => (
            <Card key={i} className="overflow-hidden">
              <CardContent className="p-0">
                <Skeleton className="h-24 w-full" />
                <div className="space-y-2 p-4">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <FileSpreadsheet className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-sm font-medium text-muted-foreground">Nenhuma consulta ainda</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Crie uma nova consulta na página inicial
            </p>
            <Link href="/" className={cn(buttonVariants(), "mt-4 inline-flex")}>
              Nova consulta
            </Link>
          </CardContent>
        </Card>
      ) : viewMode === "grid" ? (
        <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", isSelectMode && "pb-24")}>
          {filteredJobs.map((j) => (
            <Card
              key={j.id}
              className={cn(
                "group relative transition-all duration-200 hover:shadow-card-hover hover:border-primary/20",
                isSelectMode ? "cursor-pointer" : "cursor-default"
              )}
              onClick={isSelectMode ? () => toggleSelect(j.id) : undefined}
            >
              {isSelectMode ? (
                <div
                  className="absolute top-2 left-2 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border-2 border-primary bg-background"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSelect(j.id);
                  }}
                >
                  {selectedIds.has(j.id) ? (
                    <CheckSquare className="h-5 w-5 text-primary" />
                  ) : (
                    <Square className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
              ) : (
                <div
                  className="absolute top-2 right-2 z-10"
                  onClick={(e) => e.stopPropagation()}
                >
                  <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    }
                  />
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={(e) => {
                        e.preventDefault();
                        setDeletingJob(j);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                      Excluir consulta
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                </div>
              )}
              <CardContent className="p-0">
                {isSelectMode ? (
                  <div className="block">
                    <div className="flex h-20 items-center justify-center bg-muted/50">
                      <FileSpreadsheet className="h-10 w-10 text-muted-foreground" />
                    </div>
                    <div className="space-y-3 p-4">
                      <h3 className="font-medium text-foreground">
                        {MESES[j.mes] ?? j.mes + 1} / {j.ano}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {j.cnpjs_count} CNPJs
                        </Badge>
                        {statusBadge(j.status)}
                      </div>
                    </div>
                  </div>
                ) : (
                  <Link href={`/jobs/${j.id}`} className="block">
                    <div className="flex h-20 items-center justify-center bg-muted/50">
                      <FileSpreadsheet className="h-10 w-10 text-muted-foreground" />
                    </div>
                    <div className="space-y-3 p-4">
                      <h3 className="font-medium text-foreground">
                        {MESES[j.mes] ?? j.mes + 1} / {j.ano}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {j.cnpjs_count} CNPJs
                        </Badge>
                        {statusBadge(j.status)}
                      </div>
                    </div>
                  </Link>
                )}
                <div className="flex items-center justify-between px-4 pb-4 text-xs text-muted-foreground">
                  <span>{formatRelative(j.created_at)}</span>
                  {!isSelectMode &&
                    (j.status === "completed" && (j.storage_path || j.drive_file_id) ? (
                      <a
                        href={`/api/jobs/${j.id}/download`}
                        download="resultado_SCR.xlsx"
                        className="flex items-center gap-1 text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Download className="h-3.5 w-3.5" />
                        Baixar
                      </a>
                    ) : (
                      <Link
                        href={`/jobs/${j.id}`}
                        className="text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Ver detalhes
                      </Link>
                    ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className={cn("space-y-2", isSelectMode && "pb-24")}>
          {filteredJobs.map((j) => (
            <Card
              key={j.id}
              className={cn(
                "group transition-colors hover:border-primary/20",
                isSelectMode && "cursor-pointer"
              )}
              onClick={isSelectMode ? () => toggleSelect(j.id) : undefined}
            >
              <CardContent className="flex flex-row items-center gap-4 p-4">
                {isSelectMode && (
                  <div
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border-2 border-primary bg-background"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelect(j.id);
                    }}
                  >
                    {selectedIds.has(j.id) ? (
                      <CheckSquare className="h-5 w-5 text-primary" />
                    ) : (
                      <Square className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                )}
                {isSelectMode ? (
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted/50">
                      <FileSpreadsheet className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">
                          {MESES[j.mes] ?? j.mes + 1} / {j.ano}
                        </span>
                        {statusBadge(j.status)}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {j.cnpjs_count} CNPJs · {formatDate(j.created_at)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <Link href={`/jobs/${j.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted/50">
                    <FileSpreadsheet className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foreground">
                        {MESES[j.mes] ?? j.mes + 1} / {j.ano}
                      </span>
                      {statusBadge(j.status)}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {j.cnpjs_count} CNPJs · {formatDate(j.created_at)}
                    </p>
                  </div>
                </Link>
                )}
                {!isSelectMode && (
                <div className="flex shrink-0 items-center gap-2">
                  {j.status === "completed" && (j.storage_path || j.drive_file_id) ? (
                    <a
                      href={`/api/jobs/${j.id}/download`}
                      download="resultado_SCR.xlsx"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button variant="outline" size="sm">
                        <Download className="mr-2 h-4 w-4" />
                        Baixar
                      </Button>
                    </a>
                  ) : (
                    <Link href={`/jobs/${j.id}`}>
                      <Button variant="ghost" size="sm">
                        Ver
                      </Button>
                    </Link>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      }
                    />
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeletingJob(j)}
                      >
                        <Trash2 className="h-4 w-4" />
                        Excluir consulta
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {isSelectMode && filteredJobs.length > 0 && (
        <div className="sticky bottom-4 z-20 mx-auto flex max-w-2xl items-center justify-between gap-4 rounded-xl border border-border bg-background/95 p-4 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-background/80">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">
              {selectedIds.size} {selectedIds.size === 1 ? "selecionada" : "selecionadas"}
            </span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={selectAll}>
                Selecionar todas
              </Button>
              <Button variant="ghost" size="sm" onClick={clearSelection}>
                Desmarcar
              </Button>
            </div>
          </div>
          <Button
            variant="destructive"
            size="sm"
            disabled={selectedIds.size === 0 || bulkDeleting}
            onClick={() => {
              if (selectedIds.size > 0) {
                if (confirm(`Excluir ${selectedIds.size} consulta(s)? Esta ação não pode ser desfeita.`)) {
                  handleBulkDelete();
                }
              }
            }}
          >
            {bulkDeleting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Excluindo…
              </>
            ) : (
              <>
                <Trash2 className="mr-2 h-4 w-4" />
                Excluir selecionadas
              </>
            )}
          </Button>
        </div>
      )}

      <Dialog open={!!deletingJob} onOpenChange={(open) => !open && setDeletingJob(null)}>
        <DialogContent showCloseButton={!deleting}>
          <DialogHeader>
            <DialogTitle>Excluir consulta</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir a consulta{" "}
              {deletingJob
                ? `${MESES[deletingJob.mes] ?? deletingJob.mes + 1}/${deletingJob.ano}`
                : ""}
              ? Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter showCloseButton={false}>
            <Button
              variant="outline"
              onClick={() => setDeletingJob(null)}
              disabled={deleting}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteJob}
              disabled={deleting}
            >
              {deleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Excluindo…
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Excluir
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
