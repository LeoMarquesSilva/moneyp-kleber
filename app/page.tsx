"use client";

import { useState, useCallback } from "react";
import { JobProgressModal } from "@/components/JobProgressModal";

const MESES = [
  "jan.", "fev.", "mar.", "abr.", "mai.", "jun.",
  "jul.", "ago.", "set.", "out.", "nov.", "dez.",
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
      <h1 className="text-xl font-semibold text-zinc-100 sm:text-2xl">
        Nova consulta SCR
      </h1>
      <p className="mt-1 text-sm text-zinc-500">
        Selecione o mês/ano e informe os CNPJs. O resultado será consolidado em Excel.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="mes" className="block text-sm font-medium text-zinc-300">
              Mês
            </label>
            <select
              id="mes"
              value={mes}
              onChange={(e) => setMes(Number(e.target.value))}
              className="mt-1 block w-full min-h-[44px] rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              required
            >
              {MESES.map((m, i) => (
                <option key={m} value={i}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ano" className="block text-sm font-medium text-zinc-300">
              Ano
            </label>
            <select
              id="ano"
              value={ano}
              onChange={(e) => setAno(Number(e.target.value))}
              className="mt-1 block w-full min-h-[44px] rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              required
            >
              {[ano - 2, ano - 1, ano, ano + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="cnpjs" className="block text-sm font-medium text-zinc-300">
            CNPJs (um por linha)
          </label>
          <textarea
            id="cnpjs"
            rows={6}
            value={cnpjsText}
            onChange={(e) => setCnpjsText(e.target.value)}
            placeholder="00.000.000/0001-00&#10;11.111.111/0001-11"
            className="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100 placeholder-zinc-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
          <div className="mt-2 flex items-center gap-3">
            <label className="cursor-pointer text-sm text-blue-400 hover:text-blue-300 focus-within:ring-2 focus-within:ring-blue-500 focus-within:ring-offset-2 focus-within:ring-offset-zinc-900 rounded">
              <span className="inline-block min-h-[44px] min-w-[44px] flex items-center justify-center">
                Anexar .txt
              </span>
              <input
                type="file"
                accept=".txt,text/plain"
                onChange={handleFile}
                className="sr-only"
                aria-label="Enviar arquivo .txt com CNPJs"
              />
            </label>
            <span className="text-xs text-zinc-500">
              ou cole a lista acima
            </span>
          </div>
        </div>

        {error && (
          <p className="text-sm text-red-400" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="min-h-[44px] w-full rounded-lg bg-blue-600 px-4 py-2 font-medium text-white transition-colors duration-200 hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-zinc-900 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {loading ? "Criando job…" : "Consultar SCR"}
        </button>
      </form>

      {jobId && (
        <JobProgressModal
          jobId={jobId}
          open={modalOpen}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
