"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const PASSPORT_DAYS = 180, DEFAULT_DAYS = 90, CRITICAL_DAYS = 30;
function statusOf(berlaku: string, jenis: string) {
  const today = new Date(); today.setHours(0,0,0,0);
  const sisa = Math.floor((new Date(berlaku).getTime()-today.getTime())/86400000);
  const paspor = /paspor|passport/i.test(jenis || "");
  const batas = paspor ? PASSPORT_DAYS : DEFAULT_DAYS;
  if (sisa < 0) return { st:"expired", sisa, paspor };
  if (sisa <= CRITICAL_DAYS) return { st:"kritis", sisa, paspor };
  if (sisa <= batas) return { st:"waspada", sisa, paspor };
  return { st:"aman", sisa, paspor };
}
function fmt(iso: string) { if (!iso) return "—"; const [y,m,d]=iso.split("-"); return `${d}/${m}/${y}`; }
const ST: Record<string,string> = { expired:"KADALUWARSA", kritis:"KRITIS", waspada:"WASPADA", aman:"AMAN" };

interface DocRow {
  id: string; jenis: string; nomor: string; berlaku: string;
  crew: { name: string; jabatan: string; ship: { name: string } } | null;
}

const GROUPS = [
  { key:"expired", label:"01 — Sudah Kadaluwarsa",   cls:"badge-danger" },
  { key:"kritis",  label:"02 — Kritis (≤30 hari)",  cls:"badge-warn" },
  { key:"waspada", label:"03 — Waspada (mendekati)", cls:"badge-muted" },
];

export default function AlertPage() {
  const [items, setItems] = useState<DocRow[]>([]);
  const [loading, setLoading] = useState(true);
  const sb = createClient();

  useEffect(() => {
    sb.from("documents")
      .select("id, jenis, nomor, berlaku, crew:crew_id(name, jabatan, ship:ship_id(name))")
      .order("berlaku")
      .then(({ data }) => {
        setItems((data || []) as unknown as DocRow[]);
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="page"><div style={{color:"var(--muted)",fontSize:12}}>Memuat…</div></div>;

  const hasAny = GROUPS.some(g => items.some(r => statusOf(r.berlaku, r.jenis).st === g.key));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="page-title">Alert Kedaluwarsa</div>
          <div className="page-sub">Dokumen yang perlu tindakan segera</div>
        </div>
      </div>

      {!hasAny && <div className="tbl-empty">Tidak ada dokumen yang perlu alert saat ini.</div>}

      {GROUPS.map(g => {
        const list = items.filter(r => statusOf(r.berlaku, r.jenis).st === g.key);
        if (!list.length) return null;
        return (
          <div key={g.key} className="alert-group">
            <div className="ag-head">
              <h2 className="ag-title">{g.label}</h2>
              <span className={`badge ${g.cls}`}>{list.length}</span>
            </div>
            <div className="doc-list" style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:"var(--radius)"}}>
              {list.map(r => {
                const { st, sisa, paspor } = statusOf(r.berlaku, r.jenis);
                return (
                  <div key={r.id} className="doc-row">
                    <div>
                      <div className="dr-name">
                        {r.crew?.name || "—"}
                        <span style={{color:"var(--muted)",fontWeight:400}}> · {r.crew?.ship?.name || "—"}</span>
                      </div>
                      <div className="dr-jenis">{r.jenis} · {r.nomor || "—"} · {r.crew?.jabatan || "—"}</div>
                    </div>
                    <div style={{marginLeft:"auto",textAlign:"right"}}>
                      <div>
                        <span className={`st ${st}`}>{ST[st]}</span>
                        {paspor && <span className="st paspor">PASPOR</span>}
                      </div>
                      <div className="dr-sisa" style={{marginTop:4}}>
                        {fmt(r.berlaku)} · {sisa < 0 ? `LW ${Math.abs(sisa)}h` : `${sisa}h`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
