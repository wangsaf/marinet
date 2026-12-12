"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const sb = createClient();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError("");
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) { setError(error.message); setLoading(false); return; }
    router.push("/dashboard");
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-logo">
          <div className="login-mark">MN</div>
          <div>
            <div className="login-title">MARINET</div>
            <div className="login-sub">DOC EXPIRY CONTROL</div>
          </div>
        </div>
        <form onSubmit={handleLogin}>
          <div className="form-field">
            <label className="form-label">EMAIL</label>
            <input className="form-input" type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoFocus />
          </div>
          <div className="form-field">
            <label className="form-label">PASSWORD</label>
            <input className="form-input" type="password" value={password} onChange={e=>setPassword(e.target.value)} required />
          </div>
          {error && <div className="form-err">{error}</div>}
          <button className="btn btn-primary" style={{width:"100%",marginTop:"20px",justifyContent:"center"}} disabled={loading}>
            {loading ? "Masuk..." : "Masuk"}
          </button>
        </form>
      </div>
    </div>
  );
}
