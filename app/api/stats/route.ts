import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

const PASSPORT_DAYS = 180, DEFAULT_DAYS = 90, CRITICAL_DAYS = 30;

function statusOf(berlaku: string, jenis: string) {
  const today = new Date(); today.setHours(0,0,0,0);
  const sisa = Math.floor((new Date(berlaku).getTime() - today.getTime()) / 86400000);
  const paspor = /paspor|passport/i.test(jenis || "");
  const batas = paspor ? PASSPORT_DAYS : DEFAULT_DAYS;
  if (sisa < 0) return "expired";
  if (sisa <= CRITICAL_DAYS) return "kritis";
  if (sisa <= batas) return "waspada";
  return "aman";
}

export async function GET() {
  const sb = await createClient();
  const { data, error } = await sb.from("documents").select("berlaku, jenis");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const stats = { total: 0, expired: 0, kritis: 0, waspada: 0, aman: 0 };
  for (const d of data || []) {
    const st = statusOf(d.berlaku, d.jenis || "") as keyof typeof stats;
    stats.total++;
    stats[st]++;
  }
  return NextResponse.json(stats);
}
