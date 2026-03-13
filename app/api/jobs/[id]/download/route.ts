import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { downloadFromDrive } from "@/lib/google-drive";

const BUCKET = "scr-results";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 });

  const supabase = createServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Configuração do servidor incompleta (Supabase)." },
      { status: 503 }
    );
  }

  try {
    const { data: job, error: jobError } = await supabase
      .from("scr_jobs")
      .select("storage_path, drive_file_id, status")
      .eq("id", id)
      .single();

    if (jobError || !job || job.status !== "completed") {
      return NextResponse.json({ error: "Arquivo não disponível" }, { status: 404 });
    }

    let buf: Buffer;

    if (job.drive_file_id) {
      buf = await downloadFromDrive(job.drive_file_id);
    } else if (job.storage_path) {
      const { data: file, error: fileError } = await supabase.storage
        .from(BUCKET)
        .download(job.storage_path);
      if (fileError || !file) {
        return NextResponse.json({ error: "Download falhou" }, { status: 500 });
      }
      buf = Buffer.from(await file.arrayBuffer());
    } else {
      return NextResponse.json({ error: "Arquivo não disponível" }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="resultado_SCR.xlsx"`,
        "Content-Length": String(buf.length),
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro no download." }, { status: 500 });
  }
}
