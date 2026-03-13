import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { mes, ano, cnpjs } = body as { mes?: number; ano?: number; cnpjs?: string[] };
    if (
      typeof mes !== "number" ||
      typeof ano !== "number" ||
      !Array.isArray(cnpjs) ||
      cnpjs.length === 0
    ) {
      return NextResponse.json(
        { error: "Envie mes (0-11), ano e cnpjs (array não vazio)." },
        { status: 400 }
      );
    }
    const list = cnpjs.map((c) => String(c).replace(/\D/g, "")).filter(Boolean);
    if (list.length === 0) {
      return NextResponse.json({ error: "Nenhum CNPJ válido." }, { status: 400 });
    }

    const supabase = createServerClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Configuração do servidor incompleta (Supabase)." },
        { status: 503 }
      );
    }
    const { data, error } = await supabase
      .from("scr_jobs")
      .insert({
        status: "queued",
        mes,
        ano,
        cnpjs: list,
        cnpjs_count: list.length,
        progress_current: 0,
        progress_total: list.length,
      })
      .select("id")
      .single();

    if (error) {
      console.error("Supabase insert error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ id: data.id });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro ao criar job." }, { status: 500 });
  }
}

export async function GET() {
  try {
    const supabase = createServerClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Configuração do servidor incompleta (Supabase)." },
        { status: 503 }
      );
    }
    const { data, error } = await supabase
      .from("scr_jobs")
      .select("id, status, mes, ano, cnpjs_count, progress_current, progress_total, created_at, storage_path, drive_file_id")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      console.error("Supabase list error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json(data ?? []);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro ao listar jobs." }, { status: 500 });
  }
}
