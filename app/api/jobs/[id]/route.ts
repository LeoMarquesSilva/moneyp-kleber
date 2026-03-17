import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

type Params = { params: Promise<{ id: string }> | { id: string } };

async function getParams(context: Params) {
  const params = context.params;
  return typeof (params as Promise<{ id: string }>).then === "function"
    ? (await (params as Promise<{ id: string }>)).id
    : (params as { id: string }).id;
}

export async function DELETE(_request: Request, context: Params) {
  const id = await getParams(context);
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 });

  const supabase = createServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Configuração do servidor incompleta (Supabase)." },
      { status: 503 }
    );
  }

  try {
    const { error: delResErr } = await supabase
      .from("scr_resultados")
      .delete()
      .eq("job_id", id);

    if (delResErr) {
      console.error("Erro ao excluir resultados:", delResErr);
      return NextResponse.json({ error: delResErr.message }, { status: 500 });
    }

    const { error: delJobErr } = await supabase
      .from("scr_jobs")
      .delete()
      .eq("id", id);

    if (delJobErr) {
      console.error("Erro ao excluir job:", delJobErr);
      return NextResponse.json({ error: delJobErr.message }, { status: 500 });
    }

    return new NextResponse(null, { status: 204 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro ao excluir consulta." }, { status: 500 });
  }
}

export async function GET(_request: Request, context: Params) {
  const id = await getParams(context);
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
