import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { importCache } from "@/lib/import-cache";
import { randomBytes } from "crypto";

const FIELD_HINTS: Record<string, RegExp> = {
  berlaku:    /berlaku|masa|expired?|expiry|exp.?date|sampai|s\/d|until|akhir|end.?date|valid/i,
  terbit:     /terbit|issued|mulai|start|awal|effective/i,
  jenis:      /jenis|tipe|type|kategori|category|dokumen|document/i,
  nomor:      /nomor|no[._]?\s?|number|nr|id.?doc|nik/i,
  nama_crew:  /nama|name|pemilik|holder|pegawai|karyawan|person/i,
  jabatan:    /jabatan|posisi|position|rank|role/i,
  nama_kapal: /kapal|vessel|ship|boat/i,
  penerbit:   /penerbit|issuer|instansi|lembaga|kantor|authority/i,
  ket:        /ket\.?|catatan|note|remark|divisi|unit|dept|lokasi/i,
};

function norm(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

function colKind(vals: string[]): string {
  const nonempty = vals.filter(Boolean);
  if (!nonempty.length) return "teks";
  const dateOk = nonempty.filter(v => !isNaN(new Date(v).getTime())).length;
  return dateOk / nonempty.length >= 0.6 ? "tanggal" : "teks";
}

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const file = form.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "Pilih file dulu." }, { status: 400 });

  const buf = Buffer.from(await file.arrayBuffer());
  let rows: string[][];
  try {
    const wb = XLSX.read(buf, { type: "buffer", cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });
    rows = raw.map(r => (r as unknown[]).map(norm));
  } catch {
    return NextResponse.json({ error: "File tidak bisa dibaca." }, { status: 400 });
  }

  if (!rows.length) return NextResponse.json({ error: "File kosong." }, { status: 400 });
  const hi = rows.findIndex(r => r.filter(Boolean).length >= 2);
  if (hi < 0) return NextResponse.json({ error: "Tidak ada header." }, { status: 400 });

  const headers = rows[hi];
  const body = rows.slice(hi + 1).filter(r => r.some(Boolean));

  const mapping_suggest: Record<string, number> = {};
  const used = new Set<number>();
  for (const [field, rx] of Object.entries(FIELD_HINTS)) {
    for (let i = 0; i < headers.length; i++) {
      if (used.has(i)) continue;
      if (rx.test(headers[i])) { mapping_suggest[field] = i; used.add(i); break; }
    }
  }

  const columns = headers.map((h, ci) => {
    const vals = body.map(r => r[ci] || "");
    return {
      index: ci, name: h || "Kolom " + (ci+1), kind: colKind(vals),
      samples: vals.filter(Boolean).slice(0, 4),
      empty: vals.filter(v => !v).length, total: body.length
    };
  });

  const token = randomBytes(8).toString("hex");
  importCache.set(token, { headers, rows: body, file: file.name });
  return NextResponse.json({ token, file: file.name, row_count: body.length, headers, columns, mapping_suggest });
}
