"use client";
import { useState } from "react";

const FIELDS = [
  { key: "berlaku",    label: "Berlaku s/d (EXPIRY)", req: true },
  { key: "terbit",     label: "Tanggal Terbit",        req: false },
  { key: "jenis",      label: "Jenis Dokumen",         req: false },
  { key: "nomor",      label: "Nomor Dokumen",         req: false },
  { key: "nama_crew",  label: "Nama Crew",             req: false },
  { key: "jabatan",    label: "Jabatan / Rank",        req: false },
  { key: "nama_kapal", label: "Nama Kapal",            req: false },
  { key: "penerbit",   label: "Penerbit / Instansi",   req: false },
  { key: "ket",        label: "Keterangan",            req: false },
];

interface ColInfo { index: number; name: string; kind: string; samples: string[]; empty: number; total: number; }
interface AnalyzeResult {
  token: string; file: string; row_count: number;
  headers: string[]; columns: ColInfo[];
  mapping_suggest: Record<string, number>;
}
interface CommitResult { saved: number; skipped: number; ships_created: number; crew_created: number; }

function dot(step: number, active: number) {
  const cls = step === active ? " active" : active > step ? " done" : "";
  return <div className={`step-dot${cls}`}>{active > step ? "✓" : step}</div>;
}

export default function ImporPage() {
  const [ana, setAna]         = useState<AnalyzeResult | null>(null);
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [step, setStep]       = useState(1);
  const [loading, setLoading] = useState(false);
  const [result, setResult]   = useState<CommitResult | null>(null);
  const [err, setErr]         = useState("");
  const [toast, setToast]     = useState("");

  function showToast(msg: string) {
    setToast(msg); setTimeout(() => setToast(""), 3500);
  }

  async function handleFile(file: File) {
    setErr(""); setLoading(true);
    const fd = new FormData(); fd.append("file", file);
    const r = await fetch("/api/impor/analyze", { method: "POST", body: fd });
    const d = await r.json();
    setLoading(false);
    if (!r.ok) { setErr(d.error || "Gagal analisis."); return; }
    setAna(d);
    setMapping(Object.fromEntries(Object.entries(d.mapping_suggest as Record<string,number>).map(([k,v])=>[k,v])));
    setStep(2); setResult(null);
    showToast("File terbaca. Periksa pemetaan kolom.");
  }

  async function handleCommit() {
    if (!ana) return;
    if (mapping.berlaku === undefined) { setErr("Kolom Berlaku s/d wajib dipetakan."); return; }
    setLoading(true); setErr("");
    const r = await fetch("/api/impor/commit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: ana.token, mapping }),
    });
    const d = await r.json();
    setLoading(false);
    if (!r.ok) { setErr(d.error || "Gagal simpan."); return; }
    setResult(d); setStep(3);
    showToast(`Tersimpan ${d.saved} dokumen.`);
  }

  function reset() {
    setAna(null); setMapping({}); setStep(1); setResult(null); setErr("");
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="page-title">Impor Data</div>
          <div className="page-sub">Unggah master database Excel, petakan kolom, lalu simpan</div>
        </div>
      </div>

      <div className="steps-bar">
        {dot(1, step)}<div className="step-line"></div>
        {dot(2, step)}<div className="step-line"></div>
        {dot(3, step)}
      </div>
      <div className="steps-label">
        <span>Unggah File</span><span>Pemetaan Kolom</span><span>Selesai</span>
      </div>

      {err && <div style={{color:"var(--danger)",fontSize:12,marginBottom:12,padding:"10px 16px",background:"color-mix(in srgb, var(--danger) 10%, var(--surface))",borderRadius:"var(--radius)",border:"1px solid color-mix(in srgb, var(--danger) 30%, var(--border))"}}>{err}</div>}

      {/* Step 1 */}
      {step === 1 && (
        <div className="card">
          <div className="card-hd"><span className="card-title">1 — UNGGAH FILE EXCEL</span></div>
          <div className="dropzone"
            onDragOver={e=>{e.preventDefault();(e.currentTarget as HTMLElement).classList.add("drag")}}
            onDragLeave={e=>(e.currentTarget as HTMLElement).classList.remove("drag")}
            onDrop={e=>{e.preventDefault();(e.currentTarget as HTMLElement).classList.remove("drag");const f=e.dataTransfer.files[0];if(f)handleFile(f);}}
            onClick={()=>document.getElementById("fileInput")?.click()}>
            <div className="dz-icon">↑</div>
            <div className="dz-main">{loading ? "Menganalisis file…" : "Tarik file ke sini"}</div>
            <div className="dz-sub">atau <button className="linkbtn" onClick={e=>{e.stopPropagation();document.getElementById("fileInput")?.click();}}>pilih file</button> — .xlsx / .xlsm / .csv, maks 32 MB</div>
          </div>
          <input id="fileInput" type="file" accept=".xlsx,.xlsm,.csv" hidden
            onChange={e=>{const f=e.target.files?.[0];if(f)handleFile(f);}} />
        </div>
      )}

      {/* Step 2 */}
      {step === 2 && ana && (
        <>
          <div className="card">
            <div className="card-hd">
              <span className="card-title">2 — PEMETAAN KOLOM</span>
              <span className="tag">DETEKSI OTOMATIS</span>
            </div>
            <p className="card-note">Kolom <strong>Berlaku s/d</strong> wajib dipetakan. Sisanya opsional.</p>
            <div className="map-grid">
              {FIELDS.map(f => (
                <div key={f.key} className="map-item">
                  <div className="map-label">{f.label}{f.req && <span className="req-mark">*</span>}</div>
                  <select value={mapping[f.key] ?? ""}
                    onChange={e => {
                      const v = e.target.value;
                      setMapping(prev => v === "" ? Object.fromEntries(Object.entries(prev).filter(([k])=>k!==f.key)) : {...prev,[f.key]:parseInt(v,10)});
                    }}>
                    <option value="">— tidak dipakai —</option>
                    {ana.headers.map((h,i) => (
                      <option key={i} value={i}>{i+1}. {h || "(kosong)"}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="diag-wrap">
              <div className="section-label">DIAGNOSTIK KOLOM</div>
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead><tr><th>Kolom</th><th>Tipe</th><th>Kosong</th><th>Contoh</th></tr></thead>
                  <tbody>
                    {ana.columns.map(c => (
                      <tr key={c.index}>
                        <td className="mono">{c.name}</td>
                        <td><span className={`st ${c.kind==="tanggal"?"waspada":c.kind==="angka"?"aman":"bad"}`}>{c.kind}</span></td>
                        <td className="mono">{c.empty}/{c.total}</td>
                        <td className="mono" style={{color:"var(--muted)"}}>{c.samples.slice(0,3).join(" · ") || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card-actions">
              <button className="btn btn-ghost" onClick={reset}>← Ulang</button>
              <button className="btn btn-primary" disabled={loading || mapping.berlaku === undefined} onClick={handleCommit}>
                {loading ? "Menyimpan…" : `Simpan ${ana.row_count} Baris ke Database`}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Step 3 */}
      {step === 3 && result && (
        <div className="card">
          <div className="card-hd"><span className="card-title">3 — SELESAI</span></div>
          <div className="confirm-summary">
            <div className="issue-row">
              <div className="issue-box ok"><div className="ib-k">TERSIMPAN</div><div className="ib-v">{result.saved}</div><div className="ib-d">dokumen berhasil</div></div>
              <div className="issue-box"><div className="ib-k">DILEWATI</div><div className="ib-v">{result.skipped}</div><div className="ib-d">tanggal tidak valid</div></div>
              <div className="issue-box"><div className="ib-k">KAPAL BARU</div><div className="ib-v">{result.ships_created}</div><div className="ib-d">dibuat otomatis</div></div>
              <div className="issue-box"><div className="ib-k">CREW BARU</div><div className="ib-v">{result.crew_created}</div><div className="ib-d">dibuat otomatis</div></div>
            </div>
          </div>
          <div className="card-actions">
            <button className="btn btn-ghost" onClick={reset}>Impor File Lain</button>
            <a className="btn btn-primary" href="/dashboard">Lihat Dashboard →</a>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast-host">
          <div className="toast ok">{toast}</div>
        </div>
      )}
    </div>
  );
}
