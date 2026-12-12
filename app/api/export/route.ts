import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import * as XLSX from "xlsx";

const PASSPORT_DAYS = 180, DEFAULT_DAYS = 90, CRITICAL_DAYS = 30;

function statusOf(berlaku: string, jenis: string) {
  const today = new Date(); today.setHours(0,0,0,0);
  const sisa = Math.floor((new Date(berlaku).getTime()-today.getTime())/86400000);
  const paspor = /paspor|passport/i.test(jenis || "");
  const batas = paspor ? PASSPORT_DAYS : DEFAULT_DAYS;
  if (sisa < 0) return { st: "KADALUWARSA", sisa };
  if (sisa <= CRITICAL_DAYS) return { st: "KRITIS", sisa };
  if (sisa <= batas) return { st: "WASPADA", sisa };
  return { st: "AMAN", sisa };
}

export async function GET() {
  const sb = await createClient();
  const { data } = await sb
    .from("documents")
    .select("jenis, nomor, penerbit, berlaku, ket, crew:crew_id(name, jabatan, ship:ship_id(name))")
    .order("berlaku");

  const rows: (string | number)[][] = [[
    "Status","Sisa Hari","Nama Crew","Kapal","Jabatan",
    "Jenis","Nomor","Penerbit","Berlaku s/d","Keterangan"
  ]];
  for (const r of data || []) {
    const { st, sisa } = statusOf(r.berlaku, r.jenis || "");
    const crew = r.crew as any;
    rows.push([
      st, sisa,
      crew?.name || "", crew?.ship?.name || "", crew?.jabatan || "",
      r.jenis || "", r.nomor || "", r.penerbit || "", r.berlaku || "", r.ket || ""
    ]);
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "MARINET");
  const rawBuf: Buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  const uint8 = new Uint8Array(rawBuf.buffer as ArrayBuffer, rawBuf.byteOffset, rawBuf.byteLength);
  const body = new Blob([uint8.buffer as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const today = new Date().toISOString().slice(0,10);

  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="marinet-${today}.xlsx"`,
    },
  });
}
