"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const PASSPORT_DAYS = 180, DEFAULT_DAYS = 90, CRITICAL_DAYS = 30;
function statusOf(berlaku: string, jenis: string) {
  const today = new Date(); today.setHours(0,0,0,0);
  const sisa = Math.floor((new Date(berlaku).getTime()-today.getTime())/86400000);
  const paspor = /paspor|passport/i.test(jenis || "");
  if (sisa < 0) return "expired";
  if (sisa <= CRITICAL_DAYS) return "kritis";
  if (sisa <= (paspor ? PASSPORT_DAYS : DEFAULT_DAYS)) return "waspada";
  return "aman";
}

interface CrewDoc { berlaku: string; jenis: string; crew: { ship_id: string } | null; }
interface Ship { id: string; name: string; flag: string; type: string; expired?: number; kritis?: number; }

export default function KapalPage() {
  const [ships, setShips] = useState<Ship[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", flag: "", type: "" });
  const [saving, setSaving] = useState(false);
  const sb = createClient();

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const { data: shipRows } = await sb.from("ships").select("*").order("name");
    const { data: crewRows } = await sb.from("crew").select("id, ship_id");
    const { data: docs } = await sb.from("documents")
      .select("berlaku, jenis, crew:crew_id(ship_id)");

    const crewById = new Map<string, string>();
    for (const c of (crewRows || []) as any[]) crewById.set(c.id, c.ship_id);

    const docRows = (docs || []) as unknown as CrewDoc[];
    const result: Ship[] = ((shipRows || []) as Ship[]).map(s => {
      const shipDocs = docRows.filter(d => {
        const sid = d.crew ? crewById.get((d.crew as any).id ?? "") : null;
        return sid === s.id;
      });
      return {
        ...s,
        expired: shipDocs.filter(d => statusOf(d.berlaku, d.jenis) === "expired").length,
        kritis:  shipDocs.filter(d => statusOf(d.berlaku, d.jenis) === "kritis").length,
      };
    });
    setShips(result); setLoading(false);
  }

  async function addShip(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    await sb.from("ships").insert(form);
    setForm({ name: "", flag: "", type: "" }); setShowAdd(false); setSaving(false); load();
  }

  async function deleteShip(s: Ship) {
    await sb.from("ships").delete().eq("id", s.id);
    load();
  }

  if (loading) return <div className="page"><div style={{color:"var(--muted)",fontSize:12}}>Memuat…</div></div>;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="page-title">Kapal</div>
          <div className="page-sub">{ships.length} kapal terdaftar</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(!showAdd)}>+ Tambah Kapal</button>
      </div>

      {showAdd && (
        <div className="card" style={{marginBottom:24}}>
          <div className="card-hd"><span className="card-title">TAMBAH KAPAL BARU</span></div>
          <form onSubmit={addShip}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12,padding:"16px 20px"}}>
              <div className="form-field" style={{margin:0}}>
                <label className="form-label">NAMA KAPAL *</label>
                <input className="form-input" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} required />
              </div>
              <div className="form-field" style={{margin:0}}>
                <label className="form-label">BENDERA</label>
                <input className="form-input" value={form.flag} onChange={e=>setForm(f=>({...f,flag:e.target.value}))} placeholder="ID" />
              </div>
              <div className="form-field" style={{margin:0}}>
                <label className="form-label">TIPE</label>
                <input className="form-input" value={form.type} onChange={e=>setForm(f=>({...f,type:e.target.value}))} placeholder="Tanker, Cargo, dll" />
              </div>
            </div>
            <div className="card-actions">
              <button type="button" className="btn btn-ghost" onClick={()=>setShowAdd(false)}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving?"Menyimpan...":"Simpan"}</button>
            </div>
          </form>
        </div>
      )}

      {ships.length === 0 ? (
        <div className="tbl-empty">Belum ada kapal. Tambah kapal atau impor Excel — kapal dibuat otomatis saat impor.</div>
      ) : (
        <div className="kapal-grid">
          {ships.map(s => (
            <div key={s.id} className="kapal-card">
              <div className="kapal-name">{s.name}</div>
              <div className="kapal-meta">{[s.type, s.flag].filter(Boolean).join(" · ") || "—"}</div>
              <div className="kapal-stat">
                {(s.expired||0) > 0 && <span className="badge badge-danger">{s.expired} expired</span>}
                {(s.kritis||0)  > 0 && <span className="badge badge-warn">{s.kritis} kritis</span>}
                {((s.expired||0)+(s.kritis||0)) === 0 && <span className="badge badge-ok">aman</span>}
                <button className="del-btn" style={{marginLeft:"auto"}} onClick={()=>deleteShip(s)}>✕</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
