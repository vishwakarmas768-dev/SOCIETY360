"use client";

import { useState } from "react";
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

const stats = [
  { title: "Total Societies", value: "24", change: "+12.5%", note: "vs. last month", icon: Building2, tone: "blue" },
  { title: "Active Members", value: "3,842", change: "+8.2%", note: "vs. last month", icon: Users, tone: "teal" },
  { title: "Service Requests", value: "186", change: "12 pending", note: "need attention", icon: LifeBuoy, tone: "amber" },
  { title: "Annual Service Revenue", value: "₹18.6L", change: "+14.3%", note: "vs. last quarter", icon: Wallet, tone: "green" }
];

const societies = [
  { name: "Green Valley Residency", location: "Indore, Madhya Pradesh", units: "240 units", status: "Active", date: "01 Dec 2026" },
  { name: "Lakeview Heights", location: "Bhopal, Madhya Pradesh", units: "186 units", status: "Active", date: "28 Nov 2026" },
  { name: "Palm Meadows", location: "Pune, Maharashtra", units: "312 units", status: "Onboarding", date: "25 Nov 2026" },
  { name: "Sunshine Enclave", location: "Raipur, Chhattisgarh", units: "128 units", status: "Review", date: "21 Nov 2026" }
];

export default function DashboardClient() {
  const [active, setActive] = useState("Dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filteredSocieties = societies.filter((s) =>
    (s.name + " " + s.location).toLowerCase().includes(query.toLowerCase())
  );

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
          <div className="topbar-actions"><div className="search-box"><Search size={16}/><input aria-label="Search" placeholder="Search anything..." /></div><button className="icon-button notification-button" aria-label="Notifications"><Bell size={18}/><i/></button><div className="top-divider"/><button className="admin-menu"><div className="profile-avatar">SA</div><span><b>Super Admin</b><small>Administrator</small></span><ChevronDown size={15}/></button></div>
        </header>

        <div className="content">
          <div className="welcome-row"><div><div className="eyebrow"><span className="live-dot"/> PLATFORM OVERVIEW</div><h1>Good morning, Admin <span>✦</span></h1><p>Here’s what’s happening across your societies today.</p></div><button className="date-button"><CalendarDays size={16}/> 07 December 2026 <ChevronDown size={14}/></button></div>

          <div className="stat-grid">
            {stats.map(({ title, value, change, note, icon: Icon, tone }) => <article className="stat-card" key={title}><div className="stat-top"><div className={`stat-icon ${tone}`}><Icon size={19}/></div><button className="more-button" aria-label={`More about ${title}`}><MoreHorizontal size={19}/></button></div><div className="stat-title">{title}</div><div className="stat-value">{value}</div><div className="stat-foot">{tone === "amber" ? <span className="pending-pill"><Clock3 size={12}/>{change}</span> : <span className="positive"><ArrowUpRight size={13}/>{change}</span>}<span>{note}</span></div></article>)}
          </div>

          <div className="section-grid">
            <article className="panel performance-panel"><div className="panel-heading"><div><h2>Platform performance</h2><p>Society onboarding and growth overview</p></div><button className="select-button">Last 6 months <ChevronDown size={14}/></button></div>
              <div className="chart-legend"><span><i className="legend-navy"/> Societies onboarded</span><span><i className="legend-teal"/> Active members (×100)</span></div>
              <div className="chart-wrap"><div className="y-labels"><span>40</span><span>30</span><span>20</span><span>10</span><span>0</span></div><div className="chart-main"><div className="grid-lines"><i/><i/><i/><i/><i/></div><svg viewBox="0 0 620 190" preserveAspectRatio="none" role="img" aria-label="Illustrative platform growth chart"><defs><linearGradient id="areaN" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#17345f" stopOpacity=".16"/><stop offset="100%" stopColor="#17345f" stopOpacity="0"/></linearGradient><linearGradient id="areaT" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#13a89a" stopOpacity=".14"/><stop offset="100%" stopColor="#13a89a" stopOpacity="0"/></linearGradient></defs><path d="M0 145 C55 138 70 126 124 130 S205 104 248 111 S326 80 372 89 S450 58 496 68 S570 35 620 28 L620 190 L0 190Z" fill="url(#areaN)"/><path d="M0 160 C58 154 79 143 124 149 S202 130 248 137 S322 119 372 124 S445 100 496 108 S570 83 620 76 L620 190 L0 190Z" fill="url(#areaT)"/><path d="M0 145 C55 138 70 126 124 130 S205 104 248 111 S326 80 372 89 S450 58 496 68 S570 35 620 28" fill="none" stroke="#17345f" strokeWidth="3" vectorEffect="non-scaling-stroke"/><path d="M0 160 C58 154 79 143 124 149 S202 130 248 137 S322 119 372 124 S445 100 496 108 S570 83 620 76" fill="none" stroke="#13a89a" strokeWidth="3" vectorEffect="non-scaling-stroke"/><circle cx="496" cy="68" r="4.5" fill="#17345f" stroke="white" strokeWidth="2"/><circle cx="496" cy="108" r="4.5" fill="#13a89a" stroke="white" strokeWidth="2"/></svg><div className="x-labels"><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span></div></div></div>
            </article>
            <article className="panel distribution-panel"><div className="panel-heading"><div><h2>Society status</h2><p>Current portfolio breakdown</p></div><button className="more-button" aria-label="More options"><MoreHorizontal size={19}/></button></div><div className="donut-area"><div className="donut"><div className="donut-inner"><b>24</b><span>Total societies</span></div></div></div><div className="status-list"><div><span><i className="status-dot active-dot"/>Active</span><b>18 <small>75%</small></b></div><div><span><i className="status-dot onboarding-dot"/>Onboarding</span><b>4 <small>17%</small></b></div><div><span><i className="status-dot review-dot"/>Under review</span><b>2 <small>8%</small></b></div></div></article>
          </div>

          <article className="panel societies-panel"><div className="panel-heading societies-heading"><div><h2>Recently added societies</h2><p>Keep track of your latest society partnerships</p></div><div className="table-actions"><div className="table-search"><Search size={15}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search societies..." aria-label="Search societies"/></div><button className="primary-button" onClick={() => setActive("Society Registration")}><Plus size={16}/> Add society</button></div></div>
            <div className="table-scroll"><table><thead><tr><th>SOCIETY NAME</th><th>UNITS</th><th>STATUS</th><th>SERVICE START DATE</th><th/></tr></thead><tbody>{filteredSocieties.map((society) => <tr key={society.name}><td><div className="society-cell"><div className="society-symbol"><Building2 size={17}/></div><div><b>{society.name}</b><span>{society.location}</span></div></div></td><td>{society.units}</td><td><span className={`status-badge ${society.status.toLowerCase()}`}><i/>{society.status}</span></td><td>{society.date}</td><td><button className="row-more" aria-label={`Options for ${society.name}`}><MoreHorizontal size={18}/></button></td></tr>)}</tbody></table>{filteredSocieties.length === 0 && <div className="empty-state">No societies match your search.</div>}</div>
            <div className="table-footer"><span>Showing <b>{filteredSocieties.length}</b> of 24 societies</span><button onClick={() => setActive("Society Management")}>View all societies <ArrowUpRight size={14}/></button></div>
          </article>
          <div className="disclaimer"><AlertCircle size={14}/> Dashboard figures and society entries are illustrative demo data, not live records.</div>
          <footer><span>© 2026 Society 360°. All rights reserved.</span><span>Built for transparency <span className="footer-heart">◆</span></span></footer>
        </div>
      </section>
    </main>
  );
}
