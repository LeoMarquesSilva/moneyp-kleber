import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { ids } = body as { ids?: string[] };

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: "Envie ids (array não vazio)." },
        { status: 400 }
      );
    }

    const validIds = ids.filter((id) => typeof id === "string" && id.length > 0);
    if (validIds.length === 0) {
      return NextResponse.json({ error: "Nenhum id válido." }, { status: 400 });
    }

    const supabase = createServerClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Configuração do servidor incompleta (Supabase)." },
        { status: 503 }
      );
    }

    const { error: delResErr } = await supabase
      .from("scr_resultados")
      .delete()
      .in("job_id", validIds);

    if (delResErr) {
      console.error("Erro ao excluir resultados:", delResErr);
      return NextResponse.json({ error: delResErr.message }, { status: 500 });
    }

    const { error: delJobErr } = await supabase
      .from("scr_jobs")
      .delete()
      .in("id", validIds);

    if (delJobErr) {
      console.error("Erro ao excluir jobs:", delJobErr);
      return NextResponse.json({ error: delJobErr.message }, { status: 500 });
    }

    return NextResponse.json({ deleted: validIds.length });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro ao excluir consultas." }, { status: 500 });
  }
}
