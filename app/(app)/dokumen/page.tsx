"use client";
import { useEffect, useState, useCallback } from "react";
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
  id: string; jenis: string; nomor: string; berlaku: string; penerbit: string; ket: string;
  crew: { name: string; jabatan: string; ship: { name: string } } | null;
}

export default function DokumenPage() {
  const [items, setItems]   = useState<DocRow[]>([]);
  const [filter, setFilter] = useState("all");
  const [q, setQ]           = useState("");
  const [loading, setLoading] = useState(true);
  const [modal, setModal]   = useState<null|{title:string;body:string;onOk:()=>void}>(null);
  const sb = createClient();

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await sb
      .from("documents")
      .select("id, jenis, nomor, berlaku, penerbit, ket, crew:crew_id(name, jabatan, ship:ship_id(name))")
      .order("berlaku");
    setItems((data || []) as unknown as DocRow[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = items.filter(r => {
    const { st } = statusOf(r.berlaku, r.jenis);
    if (filter !== "all" && st !== filter) return false;
    if (q) {
      const hay = `${r.crew?.name||""} ${r.jenis} ${r.nomor}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  async function deleteDoc(id: string) {
    await sb.from("documents").delete().eq("id", id);
    setItems(prev => prev.filter(r => r.id !== id));
    setModal(null);
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="page-title">Semua Dokumen</div>
          <div className="page-sub">{items.length} dokumen tersimpan</div>
        </div>
      </div>

      <div className="toolbar">
        <div className="chips">
          {["all","expired","kritis","waspada","aman"].map(s => (
            <button key={s} className={`chip${filter===s?" active":""}`} onClick={()=>setFilter(s)}>
              {s==="all"?"Semua":s==="expired"?"Kadaluwarsa":s.charAt(0).toUpperCase()+s.slice(1)}
            </button>
          ))}
        </div>
        <input className="search" type="search" placeholder="Cari nama / jenis / nomor…"
          value={q} onChange={e=>setQ(e.target.value)} />
      </div>

      {loading ? (
        <div style={{color:"var(--muted)",fontSize:12}}>Memuat…</div>
      ) : filtered.length === 0 ? (
        <div className="tbl-empty">
          Tidak ada data.{" "}
          <a href="/impor" style={{color:"var(--accent)"}}>Impor data</a> terlebih dahulu.
        </div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr><th>#</th><th>Nama Crew</th><th>Kapal</th><th>Jenis</th><th>Nomor</th>
                <th>Berlaku s/d</th><th>Sisa</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {filtered.map((r,i) => {
                const { st, sisa, paspor } = statusOf(r.berlaku, r.jenis);
                return (
                  <tr key={r.id} className={`row-${st}`}>
                    <td className="mono">{String(i+1).padStart(2,"0")}</td>
                    <td>{r.crew?.name||"—"}</td>
                    <td className="mono">{r.crew?.ship?.name||"—"}</td>
                    <td className="mono">{r.jenis||"—"}</td>
                    <td className="mono">{r.nomor||"—"}</td>
                    <td className="mono">{fmt(r.berlaku)}</td>
                    <td className="mono">{sisa < 0 ? `LW ${Math.abs(sisa)}h` : `${sisa}h`}</td>
                    <td>
                      <span className={`st ${st}`}>{ST[st]}</span>
                      {paspor && <span className="st paspor">PASPOR</span>}
                    </td>
                    <td>
                      <button className="del-btn" onClick={() => setModal({
                        title: "Hapus dokumen?",
                        body: `${r.crew?.name||r.nomor||"Dokumen"} — berlaku s/d ${fmt(r.berlaku)}. Tidak bisa dibatalkan.`,
                        onOk: () => deleteDoc(r.id)
                      })}>✕</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <div className="modal-back">
          <div className="modal">
            <div className="modal-title">{modal.title}</div>
            <div className="modal-body">{modal.body}</div>
            <div className="modal-actions">
              <button className="btn" onClick={()=>setModal(null)}>Batal</button>
              <button className="btn btn-danger" onClick={modal.onOk}>Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
