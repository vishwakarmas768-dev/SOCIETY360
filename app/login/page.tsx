import { signInAction } from "@/app/actions/auth";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type LoginPageProps = { searchParams: Promise<{ error?: string }> };

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (claimsData?.claims?.sub) {
    const { data: role } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", claimsData.claims.sub)
      .eq("role", "platform_super_admin")
      .maybeSingle();
    if (role) redirect("/");
  }

  const params = await searchParams;
  return (
    <main className="login-shell">
      <section className="login-brand-panel">
        <div className="login-brand-mark">360°</div>
        <div className="login-brand-name">Society <span>360°</span></div>
        <p>One Society. One Partner.<br />Complete Management. Total Transparency.</p>
        <div className="login-brand-foot">SOCIETY MANAGEMENT PLATFORM</div>
      </section>
      <section className="login-form-panel">
        <div className="login-form-wrap">
          <div className="login-eyebrow">SECURE ADMINISTRATOR ACCESS</div>
          <h1>Welcome back</h1>
          <p className="login-subtitle">Sign in to manage your Society 360° platform.</p>
          {params.error && <div className="login-error" role="alert">{decodeURIComponent(params.error)}</div>}
          <form action={signInAction} className="login-form">
            <label htmlFor="email">Email address</label>
            <input id="email" name="email" type="email" autoComplete="username" placeholder="Enter your admin email" required />
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" required />
            <button type="submit">Sign in securely <span>→</span></button>
          </form>
          <div className="login-security"><span>●</span> Protected with secure authentication and role-based access</div>
          <div className="login-footer">© 2026 Society 360°. All rights reserved.</div>
        </div>
      </section>
    </main>
  );
}
