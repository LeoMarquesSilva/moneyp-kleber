import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

type Params = { params: Promise<{ id: string }> | { id: string } };

export async function GET(_request: Request, context: Params) {
  const params = context.params;
  const id = typeof (params as Promise<{ id: string }>).then === "function"
    ? (await (params as Promise<{ id: string }>)).id
    : (params as { id: string }).id;
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 });

  const supabase = createServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Configuração do servidor incompleta (Supabase)." },
      { status: 503 }
    );
  }

  try {
    const { data, error } = await supabase
      .from("scr_jobs")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return NextResponse.json({ error: "Job não encontrado" }, { status: 404 });
      }
      console.error("Supabase error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Job não encontrado" }, { status: 404 });
    }
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Pragma": "no-cache",
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro ao buscar job." }, { status: 500 });
  }
}
