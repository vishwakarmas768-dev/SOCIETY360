"use client";

import { useState } from "react";
import { signOutAction } from "@/app/actions/auth";
import SocietyManagement, { type SocietyDetails } from "@/components/society-management";
import UserManagement, { type UserRow } from "@/components/user-management";
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, Building2, CalendarDays,
  ChevronDown, CircleHelp, ClipboardList, CreditCard, FileBarChart,
  LayoutDashboard, LifeBuoy, LogOut, Menu, Search, Settings, ShieldCheck,
  Users, Wallet, X, MoreHorizontal, Plus, Clock3, CheckCircle2, AlertCircle
} from "lucide-react";

type NavItem = { label: string; icon: typeof LayoutDashboard; group: string };

const navItems: NavItem[] = [
  { label: "Dashboard", icon: LayoutDashboard, group: "OVERVIEW" },
  { label: "Society Management", icon: Building2, group: "MANAGEMENT" },
  { label: "User Management", icon: Users, group: "MANAGEMENT" },
  { label: "Employee Management", icon: ShieldCheck, group: "MANAGEMENT" },
  { label: "Subscriptions & Commission", icon: CreditCard, group: "MANAGEMENT" },
  { label: "Financial Overview", icon: Wallet, group: "OPERATIONS" },
  { label: "Service Requests", icon: LifeBuoy, group: "OPERATIONS" },
  { label: "Vendor Management", icon: ClipboardList, group: "OPERATIONS" },
  { label: "Reports & MIS", icon: FileBarChart, group: "INSIGHTS" },
  { label: "Documents", icon: ClipboardList, group: "INSIGHTS" },
  { label: "Notifications", icon: Bell, group: "SYSTEM" },
  { label: "Audit Logs", icon: Activity, group: "SYSTEM" },
  { label: "Settings", icon: Settings, group: "SYSTEM" }
];

export type SocietyRecord = {
  id: string;
  name: string;
  city: string | null;
  state: string | null;
  status: "onboarding" | "active" | "suspended" | "archived";
  service_start_date: string | null;
};
type DashboardClientProps = { societies: SocietyRecord[]; societyDetails: SocietyDetails[]; userRows: UserRow[] };
const formatDate = (value: string | null) => value
  ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value))
  : "Not set";
const statusLabel = (value: SocietyRecord["status"]) => ({
  active: "Active", onboarding: "Onboarding", suspended: "Suspended", archived: "Archived"
}[value]);

export default function DashboardClient({ societies, societyDetails, userRows }: DashboardClientProps) {
  const [active, setActive] = useState("Dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filteredSocieties = societies.filter((s) =>
    (s.name + " " + (s.city ?? "") + " " + (s.state ?? "")).toLowerCase().includes(query.toLowerCase())
  );
  const activeCount = societies.filter((s) => s.status === "active").length;
  const onboardingCount = societies.filter((s) => s.status === "onboarding").length;
  const otherCount = societies.filter((s) => s.status === "suspended" || s.status === "archived").length;
  const activePct = societies.length ? (activeCount / societies.length) * 100 : 0;
  const onboardingPct = societies.length ? (onboardingCount / societies.length) * 100 : 0;

  return (
    <main className="app-shell">
      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Building2 size={22} strokeWidth={2.4} /></div>
          <div><div className="brand-name">society<span>360°</span></div><div className="brand-caption">MANAGEMENT PLATFORM</div></div>
          <button className="mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={19}/></button>
        </div>
        <div className="workspace"><div className="workspace-avatar">S</div><div className="workspace-copy"><b>Society 360°</b><span>Head Office Workspace</span></div><ChevronDown size={15}/></div>
        <nav className="side-nav">
          {["OVERVIEW", "MANAGEMENT", "OPERATIONS", "INSIGHTS", "SYSTEM"].map((group) => (
            <div className="nav-group" key={group}>
              <div className="nav-label">{group}</div>
              {navItems.filter((item) => item.group === group).map(({ label, icon: Icon }) => (
                <button key={label} className={`nav-link ${active === label ? "active" : ""}`} onClick={() => { setActive(label); setMobileOpen(false); }}>
                  <Icon size={17}/><span>{label}</span>
                  {label === "Service Requests" && <em>12</em>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><b>Need a hand?</b><span>Visit our help centre for guidance.</span><button onClick={() => setActive("Help Centre")}>Visit help centre <ArrowUpRight size={13}/></button></div>
          <button className="profile-mini"><div className="profile-avatar">SA</div><div><b>Super Admin</b><span>Platform Owner</span></div><MoreHorizontal size={18}/></button>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="menu-toggle" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu/></button><div className="breadcrumb">Workspace <span>/</span> <b>{active}</b></div></div>
          <div className="topbar-actions"><a href="/admin/operations" style={{ color: "#0f766e", fontWeight: 700, fontSize: 13, textDecoration: "none", whiteSpace: "nowrap" }}>Operations Console ↗</a><a href="/admin/complaints" style={{ color: "#0f766e", fontWeight: 700, fontSize: 13, textDecoration: "none", whiteSpace: "nowrap" }}>Complaints Desk ↗</a><div className="search-box"><Search size={16}/><input aria-label="Search" placeholder="Search anything..." /></div><button className="icon-button notification-button" aria-label="Notifications"><Bell size={18}/><i/></button><div className="top-divider"/><div className="admin-menu"><div className="profile-avatar">SA</div><span><b>Super Admin</b><small>Administrator</small></span><form action={signOutAction}><button className="logout-button" type="submit" aria-label="Sign out"><LogOut size={16}/></button></form></div></div>
        </header>

        <div className="content">
          {active === "Society Management" || active === "Society Registration" ? (
            <SocietyManagement societies={societyDetails} />
          ) : active === "User Management" ? (
            <UserManagement users={userRows} societies={societies.map(({ id, name }) => ({ id, name }))} />
          ) : active !== "Dashboard" ? (
            <section className="panel" style={{ padding: 32, minHeight: 360 }}>
              <div className="eyebrow"><span className="live-dot"/> SOCIETY 360 WORKSPACE</div>
              <h1 style={{ marginTop: 12 }}>{active}</h1>
              <p style={{ color: "#64748b", marginTop: 8 }}>
                This section is not connected yet. The current preview includes the Super Admin dashboard and live society summary only.
              </p>
              <div style={{ marginTop: 24, padding: 20, border: "1px solid #e2e8f0", borderRadius: 12, background: "#f8fafc" }}>
                <b>Module setup pending</b>
                <p style={{ color: "#64748b", marginTop: 6 }}>
                  No records can be created or changed from this section yet. We will enable the database workflow, permissions and forms before calling this module operational.
                </p>
              </div>
              <button className="primary-button" style={{ marginTop: 24 }} onClick={() => setActive("Dashboard")}>
                Back to Dashboard
              </button>
            </section>
          ) : (
          <>
          <div className="welcome-row"><div><div className="eyebrow"><span className="live-dot"/> LIVE PLATFORM OVERVIEW</div><h1>Welcome, Super Admin</h1><p>Live society records from your Society 360° workspace.</p></div><button className="date-button"><CalendarDays size={16}/> 07 December 2026 <ChevronDown size={14}/></button></div>

          <div className="stat-grid">
            {[
              { title: "Total Societies", value: societies.length, note: "Registered on platform", icon: Building2, tone: "blue" },
              { title: "Active Societies", value: activeCount, note: "Currently active", icon: CheckCircle2, tone: "teal" },
              { title: "Onboarding", value: onboardingCount, note: "Setup in progress", icon: Clock3, tone: "amber" },
              { title: "Suspended / Archived", value: otherCount, note: "Not currently active", icon: ShieldCheck, tone: "green" }
            ].map(({ title, value, note, icon: Icon, tone }) => <article className="stat-card" key={title}><div className="stat-top"><div className={`stat-icon ${tone}`}><Icon size={19}/></div></div><div className="stat-title">{title}</div><div className="stat-value">{value.toLocaleString("en-IN")}</div><div className="stat-foot"><span>{note}</span></div></article>)}
          </div>

          <div className="section-grid">
            <article className="panel performance-panel"><div className="panel-heading"><div><h2>Platform activity</h2><p>Activity trend chart will be enabled as operating data grows</p></div><button className="select-button">Last 6 months <ChevronDown size={14}/></button></div>
              <div className="chart-legend"><span><i className="legend-navy"/> Societies onboarded (sample)</span><span><i className="legend-teal"/> Active members (×100)</span></div>
              <div className="chart-wrap"><div className="y-labels"><span>40</span><span>30</span><span>20</span><span>10</span><span>0</span></div><div className="chart-main"><div className="grid-lines"><i/><i/><i/><i/><i/></div><svg viewBox="0 0 620 190" preserveAspectRatio="none" role="img" aria-label="Illustrative platform growth chart"><defs><linearGradient id="areaN" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#17345f" stopOpacity=".16"/><stop offset="100%" stopColor="#17345f" stopOpacity="0"/></linearGradient><linearGradient id="areaT" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#13a89a" stopOpacity=".14"/><stop offset="100%" stopColor="#13a89a" stopOpacity="0"/></linearGradient></defs><path d="M0 145 C55 138 70 126 124 130 S205 104 248 111 S326 80 372 89 S450 58 496 68 S570 35 620 28 L620 190 L0 190Z" fill="url(#areaN)"/><path d="M0 160 C58 154 79 143 124 149 S202 130 248 137 S322 119 372 124 S445 100 496 108 S570 83 620 76 L620 190 L0 190Z" fill="url(#areaT)"/><path d="M0 145 C55 138 70 126 124 130 S205 104 248 111 S326 80 372 89 S450 58 496 68 S570 35 620 28" fill="none" stroke="#17345f" strokeWidth="3" vectorEffect="non-scaling-stroke"/><path d="M0 160 C58 154 79 143 124 149 S202 130 248 137 S322 119 372 124 S445 100 496 108 S570 83 620 76" fill="none" stroke="#13a89a" strokeWidth="3" vectorEffect="non-scaling-stroke"/><circle cx="496" cy="68" r="4.5" fill="#17345f" stroke="white" strokeWidth="2"/><circle cx="496" cy="108" r="4.5" fill="#13a89a" stroke="white" strokeWidth="2"/></svg><div className="x-labels"><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span></div></div></div>
            </article>
            <article className="panel distribution-panel"><div className="panel-heading"><div><h2>Society status</h2><p>Current portfolio breakdown</p></div><button className="more-button" aria-label="More options"><MoreHorizontal size={19}/></button></div><div className="donut-area"><div className="donut" style={{ background: `conic-gradient(#173b65 0 ${activePct}%, #15aa9b ${activePct}% ${activePct + onboardingPct}%, #eab15b ${activePct + onboardingPct}% 100%)` }}><div className="donut-inner"><b>{societies.length}</b><span>Total societies</span></div></div></div><div className="status-list"><div><span><i className="status-dot active-dot"/>Active</span><b>{activeCount}</b></div><div><span><i className="status-dot onboarding-dot"/>Onboarding</span><b>{onboardingCount}</b></div><div><span><i className="status-dot review-dot"/>Suspended / Archived</span><b>{otherCount}</b></div></div></article>
          </div>

          <article className="panel societies-panel"><div className="panel-heading societies-heading"><div><h2>Society directory</h2><p>Live records registered in Society 360°</p></div><div className="table-actions"><div className="table-search"><Search size={15}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search societies..." aria-label="Search societies"/></div><button className="primary-button" onClick={() => setActive("Society Registration")}><Plus size={16}/> Add society</button></div></div>
            <div className="table-scroll"><table><thead><tr><th>SOCIETY NAME</th><th>LOCATION</th><th>STATUS</th><th>SERVICE START DATE</th><th/></tr></thead><tbody>{filteredSocieties.map((society) => <tr key={society.name}><td><div className="society-cell"><div className="society-symbol"><Building2 size={17}/></div><div><b>{society.name}</b><span>{[society.city, society.state].filter(Boolean).join(", ") || "Location not provided"}</span></div></div></td><td>{[society.city, society.state].filter(Boolean).join(", ") || "Not provided"}</td><td><span className={`status-badge ${society.status}`}><i/>{statusLabel(society.status)}</span></td><td>{formatDate(society.service_start_date)}</td><td><button className="row-more" aria-label={`Options for ${society.name}`}><MoreHorizontal size={18}/></button></td></tr>)}</tbody></table>{filteredSocieties.length === 0 && <div className="empty-state">{societies.length === 0 ? "No society records yet. Add your first society to get started." : "No societies match your search."}</div>}</div>
            <div className="table-footer"><span>Showing <b>{filteredSocieties.length}</b> of {societies.length} societies</span><button onClick={() => setActive("Society Management")}>View all societies <ArrowUpRight size={14}/></button></div>
          </article>
          <div className="disclaimer"><AlertCircle size={14}/> Society counts and directory are live database records. Member, finance and service modules will be enabled in later phases.</div>
          <footer><span>© 2026 Society 360°. All rights reserved.</span><span>Built for transparency <span className="footer-heart">◆</span></span></footer>
          </>
          )}
        </div>
      </section>
    </main>
  );
}
