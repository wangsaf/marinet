"use client";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";

const links = [
  { href: "/dashboard", icon: "◈", label: "Dashboard" },
  { href: "/kapal",     icon: "⛵", label: "Kapal" },
  { href: "/impor",     icon: "↑",  label: "Impor Data" },
  { href: "/dokumen",   icon: "≡",  label: "Semua Dokumen" },
  { href: "/alert",     icon: "⚑",  label: "Alert" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [badge, setBadge] = useState(0);
  const [date, setDate] = useState("");

  useEffect(() => {
    const tick = () => {
      const d = new Date(), p = (n: number) => String(n).padStart(2, "0");
      setDate(`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`);
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    fetch("/api/stats").then(r => r.json()).then(d => {
      setBadge((d.expired || 0) + (d.kritis || 0) + (d.waspada || 0));
    }).catch(() => {});
  }, [pathname]);

  async function handleLogout() {
    const sb = createClient();
    await sb.auth.signOut();
    router.push("/login");
  }

  return (
    <aside className="sidebar">
      <div className="sb-brand">
        <div className="sb-mark">MN</div>
        <div>
          <div className="sb-name">MARINET</div>
          <div className="sb-sub">DOC EXPIRY CONTROL</div>
        </div>
      </div>
      <nav className="sb-nav">
        {links.map(l => (
          <button key={l.href}
            className={`sb-link${pathname.startsWith(l.href) ? " active" : ""}`}
            onClick={() => router.push(l.href)}>
            <span className="sb-icon">{l.icon}</span>
            {l.label}
            {l.href === "/alert" && badge > 0 && <span className="sb-badge">{badge}</span>}
          </button>
        ))}
      </nav>
      <div className="sb-footer">
        <div style={{ marginBottom: "6px" }}>{date}</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>v1.0 · marinet</span>
          <button onClick={handleLogout} style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: "10px", fontFamily: "inherit" }}>Keluar</button>
        </div>
      </div>
    </aside>
  );
}
