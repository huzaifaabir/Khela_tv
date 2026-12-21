import { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useTheme } from '../contexts/ThemeContext.jsx';
const ITEMS = [
  ['/admin', 'ড্যাশবোর্ড', 'fa-gauge', false, true], ['/admin/calendar', 'নিউজ ক্যালেন্ডার', 'fa-calendar-days', 'admin'], ['/admin/news/new', 'নিউজ যোগ করুন', 'fa-plus', false], ['/admin/news', 'সব নিউজ', 'fa-newspaper', false, true],
  ['/admin/categories', 'ক্যাটাগরি', 'fa-folder-tree', 'admin'], ['/admin/subcategories', 'সাবক্যাটাগরি', 'fa-sitemap', 'admin'], ['/admin/users', 'ইউজার ও অ্যাক্সেস', 'fa-users-gear', 'super'],
  ['/admin/social', 'সোশ্যাল লিংক', 'fa-share-nodes', 'admin'], ['/admin/footer', 'ফুটার সেটিংস', 'fa-table-columns', 'admin'], ['/admin/editorial', 'সম্পাদকীয় তথ্য', 'fa-feather-pointed', 'admin'],
  ['/admin/ads', 'বিজ্ঞাপন', 'fa-rectangle-ad', 'super'], ['/admin/settings', 'ওয়েবসাইট সেটিংস', 'fa-gear', 'admin'], ['/admin/photocard', 'ফটোকার্ড ডিজাইন', 'fa-panorama', 'super'], ['/admin/profile', 'প্রোফাইল', 'fa-id-badge', false],
];
export default function AdminLayout() {
  const { profile, isSuper, logout } = useAuth();
  const isAdmin = profile?.role === 'admin' || isSuper;
  const isCorrespondent = profile?.role === 'correspondent';
  const { theme, toggle } = useTheme();
  const nav = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const items = ITEMS.filter((i) => !i[3] || (i[3] === 'super' ? isSuper : isAdmin));
  const visibleItems = isCorrespondent ? items.filter((i) => ['/admin', '/admin/news/new', '/admin/news', '/admin/profile'].includes(i[0])) : items;
  const out = async () => { await logout(); nav('/admin', { replace: true }); };
  const Side = (
    <div className="flex flex-col h-full">
      <Link to="/" className="flex items-center gap-2 p-4 border-b border-white/10"><img src="/logo.png" className="h-9 w-9" alt="" />{!collapsed && <span className="font-bold text-white">Khela.tv</span>}</Link>
      <nav className="flex-1 overflow-y-auto p-2 space-y-1">
        {visibleItems.map(([to, label, icon, , end]) => (
          <NavLink key={to} to={to} end={end || to === '/admin/news/new'} onClick={() => setOpen(false)} title={label}
            className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition ${isActive ? 'bg-brand text-white' : 'text-slate-300 hover:bg-white/10'}`}>
            <i className={`fa-solid ${icon} w-5 text-center`} />{!collapsed && label}
          </NavLink>
        ))}
      </nav>
      <button onClick={out} className="m-2 flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-white/10"><i className="fa-solid fa-right-from-bracket w-5 text-center" />{!collapsed && 'লগআউট'}</button>
    </div>
  );
  return (
    <div className="min-h-screen flex bg-slate-100 dark:bg-night">
      <aside className={`hidden lg:block bg-ink shrink-0 transition-all ${collapsed ? 'w-16' : 'w-64'} sticky top-0 h-screen`}>{Side}</aside>
      {open && <div className="lg:hidden fixed inset-0 z-50 flex"><div className="w-64 bg-ink">{Side}</div><div className="flex-1 bg-black/50" onClick={() => setOpen(false)} /></div>}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 h-14 bg-white dark:bg-night-card border-b border-slate-200 dark:border-night-line flex items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <button className="lg:hidden w-9 h-9" onClick={() => setOpen(true)}><i className="fa-solid fa-bars" /></button>
            <button className="hidden lg:block w-9 h-9" onClick={() => setCollapsed(!collapsed)}><i className="fa-solid fa-bars-staggered" /></button>
            <Link to="/" target="_blank" className="text-sm text-brand"><i className="fa-solid fa-arrow-up-right-from-square" /> সাইট দেখুন</Link>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={toggle} className="w-9 h-9"><i className={`fa-solid ${theme === 'dark' ? 'fa-sun text-accent' : 'fa-moon'}`} /></button>
            <div className="text-right leading-tight hidden sm:block"><p className="text-sm font-semibold">{profile.firstName} {profile.lastName}</p><p className="meta">{isSuper ? 'সুপারঅ্যাডমিন' : isCorrespondent ? 'প্রতিনিধি' : 'অ্যাডমিন'}</p></div>
          </div>
        </header>
        <main className="p-4 sm:p-6"><Outlet /></main>
      </div>
    </div>
  );
}
