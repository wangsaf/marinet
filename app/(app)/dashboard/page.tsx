"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const PASSPORT_DAYS = 180, DEFAULT_DAYS = 90, CRITICAL_DAYS = 30;

function statusOf(berlaku: string, jenis: string) {
  const today = new Date(); today.setHours(0,0,0,0);
  const sisa = Math.floor((new Date(berlaku).getTime()-today.getTime())/86400000);
  const paspor = /paspor|passport/i.test(jenis || "");
  const batas = paspor ? PASSPORT_DAYS : DEFAULT_DAYS;
  if (sisa < 0) return { st: "expired", sisa, paspor };
  if (sisa <= CRITICAL_DAYS) return { st: "kritis", sisa, paspor };
  if (sisa <= batas) return { st: "waspada", sisa, paspor };
  return { st: "aman", sisa, paspor };
}
function fmt(iso: string) {
  if (!iso) return "—";
  const [y,m,d] = iso.split("-"); return `${d}/${m}/${y}`;
}
const ST: Record<string,string> = { expired:"KADALUWARSA", kritis:"KRITIS", waspada:"WASPADA", aman:"AMAN" };

interface DocRow {
  id: string; jenis: string; nomor: string; berlaku: string;
  crew: { name: string; jabatan: string; ship: { name: string } } | null;
}

export default function DashboardPage() {
  const [stats, setStats] = useState({ total:0, expired:0, kritis:0, waspada:0, aman:0 });
  const [items, setItems] = useState<DocRow[]>([]);
  const [loading, setLoading] = useState(true);
  const sb = createClient();

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const { data } = await sb
      .from("documents")
      .select("id, jenis, nomor, berlaku, crew:crew_id(name, jabatan, ship:ship_id(name))")
      .order("berlaku");
    const rows = (data || []) as unknown as DocRow[];
    const s = { total:0, expired:0, kritis:0, waspada:0, aman:0 };
    for (const r of rows) {
      const { st } = statusOf(r.berlaku, r.jenis);
      s.total++; (s as any)[st]++;
    }
    setStats(s); setItems(rows); setLoading(false);
  }

  const expired  = items.filter(r => statusOf(r.berlaku, r.jenis).st === "expired");
  const expiring = items.filter(r => ["kritis","waspada"].includes(statusOf(r.berlaku, r.jenis).st));
  const urgent   = stats.expired + stats.kritis + stats.waspada;

  if (loading) return <div className="page"><div style={{color:"var(--muted)",fontSize:12}}>Memuat…</div></div>;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="page-title">Dashboard</div>
          <div className="page-sub">Status masa berlaku dokumen hari ini</div>
        </div>
        <a className="btn" href="/api/export">Export XLSX</a>
      </div>

      {urgent > 0 && (
        <div className="alert-bar">
          <span className="alert-dot"></span>
          <span>
            {stats.expired > 0 && `${stats.expired} kadaluwarsa  ·  `}
            {stats.kritis  > 0 && `${stats.kritis} kritis  ·  `}
            {stats.waspada > 0 && `${stats.waspada} mendekati batas`}
          </span>
        </div>
      )}

      <div className="stat-row">
        <div className="stat-card"><div className="stat-label">TOTAL DOKUMEN</div><div className="stat-num">{stats.total}</div></div>
        <div className="stat-card danger"><div className="stat-label">KADALUWARSA</div><div className="stat-num">{stats.expired}</div></div>
        <div className="stat-card warn"><div className="stat-label">KRITIS ≤30 HARI</div><div className="stat-num">{stats.kritis}</div></div>
        <div className="stat-card"><div className="stat-label">WASPADA</div><div className="stat-num">{stats.waspada}</div><div className="stat-hint">≤3 bln / ≤6 bln paspor</div></div>
        <div className="stat-card ok"><div className="stat-label">AMAN</div><div className="stat-num">{stats.aman}</div></div>
      </div>

      <div className="two-col">
        <div className="panel">
          <div className="panel-hd">
            <span className="panel-title">Sudah Kadaluwarsa</span>
            <span className="badge badge-danger">{expired.length}</span>
          </div>
          <div className="doc-list">
            {expired.length === 0
              ? <div className="list-empty">Tidak ada dokumen kadaluwarsa.</div>
              : expired.map(r => {
                  const { st, sisa, paspor } = statusOf(r.berlaku, r.jenis);
                  return (
                    <div key={r.id} className="doc-row">
                      <div>
                        <div className="dr-name">{r.crew?.name || "—"}</div>
                        <div className="dr-jenis">{r.jenis} · {r.crew?.ship?.name || "—"}</div>
                      </div>
                      <div style={{marginLeft:"auto",textAlign:"right"}}>
                        <div><span className={`st ${st}`}>{ST[st]}</span>{paspor && <span className="st paspor">PASPOR</span>}</div>
                        <div className="dr-sisa">{sisa < 0 ? `LW ${Math.abs(sisa)}h` : `${sisa}h`}</div>
                      </div>
                    </div>
                  );
                })
            }
          </div>
        </div>
        <div className="panel">
          <div className="panel-hd">
            <span className="panel-title">Mendekati Batas</span>
            <span className="badge badge-warn">{expiring.length}</span>
          </div>
          <div className="doc-list">
            {expiring.length === 0
              ? <div className="list-empty">Semua dokumen aman.</div>
              : expiring.map(r => {
                  const { st, paspor } = statusOf(r.berlaku, r.jenis);
                  return (
                    <div key={r.id} className="doc-row">
                      <div>
                        <div className="dr-name">{r.crew?.name || "—"}</div>
                        <div className="dr-jenis">{r.jenis} · {r.crew?.ship?.name || "—"}</div>
                      </div>
                      <div style={{marginLeft:"auto",textAlign:"right"}}>
                        <div><span className={`st ${st}`}>{ST[st]}</span>{paspor && <span className="st paspor">PASPOR</span>}</div>
                        <div className="dr-sisa">{fmt(r.berlaku)}</div>
                      </div>
                    </div>
                  );
                })
            }
          </div>
        </div>
      </div>
    </div>
  );
}
