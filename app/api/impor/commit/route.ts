import { NextRequest, NextResponse } from "next/server";
import { importCache } from "@/lib/import-cache";
import { createClient } from "@/lib/supabase/server";

function parseDate(v: string): string | null {
  if (!v) return null;
  const n = Number(v.replace(",", "."));
  if (!isNaN(n) && n > 20000 && n < 80000)
    return new Date((n - 25569) * 86400000).toISOString().slice(0, 10);
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function cell(row: string[], col: number | undefined): string {
  if (col === undefined || col < 0) return "";
  return (row[col] || "").trim();
}

export async function POST(req: NextRequest) {
  const { token, mapping } = await req.json();
  const cached = importCache.get(token);
  if (!cached) return NextResponse.json({ error: "Sesi habis, unggah ulang." }, { status: 410 });

  const col = mapping as Record<string, number>;
  if (col.berlaku === undefined)
    return NextResponse.json({ error: "Kolom Berlaku s/d wajib." }, { status: 400 });

  const sb = await createClient();
  let saved = 0, skipped = 0, ships_created = 0, crew_created = 0;
  const shipCache = new Map<string, string>();
  const crewCache = new Map<string, string>();

  for (const row of cached.rows) {
    const berlaku = parseDate(cell(row, col.berlaku));
    if (!berlaku) { skipped++; continue; }

    const namaKapal = cell(row, col.nama_kapal) || "Tidak Diketahui";
    let shipId = shipCache.get(namaKapal);
    if (!shipId) {
      const { data: ex } = await sb.from("ships").select("id").eq("name", namaKapal).maybeSingle();
      if (ex) {
        shipId = ex.id;
      } else {
        const { data: n } = await sb.from("ships").insert({ name: namaKapal }).select("id").single();
        shipId = n!.id; ships_created++;
      }
      shipCache.set(namaKapal, shipId!);
    }

    const namaCrew = cell(row, col.nama_crew) || "Tidak Diketahui";
    const jabatan  = cell(row, col.jabatan);
    const crewKey  = namaCrew + "__" + shipId;
    let crewId = crewCache.get(crewKey);
    if (!crewId) {
      const { data: ex } = await sb.from("crew").select("id")
        .eq("name", namaCrew).eq("ship_id", shipId!).maybeSingle();
      if (ex) {
        crewId = ex.id;
      } else {
        const { data: n } = await sb.from("crew")
          .insert({ name: namaCrew, ship_id: shipId, jabatan }).select("id").single();
        crewId = n!.id; crew_created++;
      }
      crewCache.set(crewKey, crewId!);
    }

    const { error } = await sb.from("documents").insert({
      crew_id:  crewId,
      jenis:    cell(row, col.jenis),
      nomor:    cell(row, col.nomor),
      penerbit: cell(row, col.penerbit),
      terbit:   parseDate(cell(row, col.terbit)),
      berlaku,
      ket:      cell(row, col.ket),
      sumber:   cached.file,
    });
    if (error) skipped++; else saved++;
  }

  return NextResponse.json({ saved, skipped, ships_created, crew_created });
}
