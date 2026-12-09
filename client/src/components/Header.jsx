import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useSite } from '../contexts/SiteContext.jsx';
import { useTheme } from '../contexts/ThemeContext.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import api, { asset } from '../services/api.js';
import { catPath, newsPath, fmtShort } from '../utils/format.js';

function SearchBox({ onClose }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [sugg, setSugg] = useState([]);
  useEffect(() => {
    if (q.trim().length < 2) return setSugg([]);
    const t = setTimeout(() => api.get('/search/suggest', { params: { q } }).then((r) => setSugg(r.data)).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);
  const go = (e) => { e.preventDefault(); if (q.trim()) { nav(`/search?q=${encodeURIComponent(q.trim())}`); onClose(); } };
  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="border-t border-slate-200 dark:border-night-line bg-white dark:bg-night-card">
      <form onSubmit={go} className="max-w-3xl mx-auto p-3 flex gap-2">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} className="input" placeholder="শিরোনাম, কীওয়ার্ড, ক্যাটাগরি বা লেখক দিয়ে খুঁজুন…" />
        <button className="btn-primary"><i className="fa-solid fa-magnifying-glass" /></button>
        <button type="button" onClick={onClose} className="btn-ghost"><i className="fa-solid fa-xmark" /></button>
      </form>
      {sugg.length > 0 && <ul className="max-w-3xl mx-auto px-3 pb-3">{sugg.map((s) => <li key={s._id}><Link onClick={onClose} to={newsPath(s.slug)} className="block py-1.5 hover:text-brand text-sm">{s.title}</Link></li>)}</ul>}
    </motion.div>
  );
}

export default function Header() {
  const location = useLocation();
  const { categories, settings } = useSite();
  const { theme, toggle } = useTheme();
  const { profile, loading: authLoading } = useAuth();
  const canAccessAdmin = !authLoading && ['superadmin', 'admin', 'correspondent'].includes(profile?.role);
  const [mobile, setMobile] = useState(false);
  const [more, setMore] = useState(false);
  const [search, setSearch] = useState(false);
  const [openSub, setOpenSub] = useState(null);
  const main = categories.slice(0, 8), rest = categories.slice(8);
  const logo = settings?.site.logoUrl ? asset(settings.site.logoUrl) : '/logo.png';
  useEffect(() => {
    setMobile(false);
    setOpenSub(null);
    setMore(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobile) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => { if (event.key === 'Escape') setMobile(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobile]);

  const closeMobile = () => setMobile(false);
  const link = ({ isActive }) => `px-3 py-2 text-[15px] font-semibold whitespace-nowrap rounded-md transition ${isActive ? 'text-brand' : 'hover:text-brand'}`;

  return (
    <>
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-night-card/95 backdrop-blur border-b border-slate-200 dark:border-night-line no-print">
      <div className="hidden md:block bg-ink text-slate-300 text-xs"><div className="max-w-7xl mx-auto px-4 py-1 flex justify-between"><span>{fmtShort(new Date())}</span><span>{settings?.site.tagline}</span></div></div>
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
        <Link to="/" className="shrink-0 flex items-center gap-2"><img src={logo} alt="Khela.tv" className="h-11 w-11 object-contain" /><span className="hidden sm:block font-extrabold text-xl text-brand">Khela.tv</span></Link>
        <nav className="hidden lg:flex items-center flex-1 justify-center">
          <NavLink to="/category/latest" className={link}>সর্বশেষ</NavLink>
          <NavLink to="/epaper" className={link}>ই-পেপার</NavLink>
          {main.map((c) => c.subcategories.length ? (
            <div key={c._id} className="relative group">
              <NavLink to={catPath(c.slug)} className={link}>{c.name} <i className="fa-solid fa-chevron-down text-[10px]" /></NavLink>
              <div className="absolute left-0 top-full hidden group-hover:block pt-1 z-50">
                <div className="card py-2 min-w-[180px]">{c.subcategories.map((s) => <Link key={s._id} to={catPath(c.slug, s.slug)} className="block px-4 py-2 text-sm hover:bg-brand-light dark:hover:bg-night-line hover:text-brand">{s.name}</Link>)}</div>
              </div>
            </div>
          ) : <NavLink key={c._id} to={catPath(c.slug)} className={link}>{c.name}</NavLink>)}
          {rest.length > 0 && (
            <div className="relative">
              <button onClick={() => setMore(!more)} className="px-3 py-2 hover:text-brand" aria-label="আরও"><i className="fa-solid fa-bars" /></button>
              <AnimatePresence>{more && (
                <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute right-0 top-full card py-2 min-w-[200px] z-50">
                  {rest.map((c) => <Link key={c._id} onClick={() => setMore(false)} to={catPath(c.slug)} className="block px-4 py-2 text-sm hover:text-brand hover:bg-brand-light dark:hover:bg-night-line">{c.name}</Link>)}
                </motion.div>)}</AnimatePresence>
            </div>
          )}
        </nav>
        <div className="flex items-center gap-1 ml-auto lg:ml-0">
          <button onClick={() => setSearch(!search)} className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-night-line" aria-label="সার্চ"><i className="fa-solid fa-magnifying-glass" /></button>
          <button onClick={toggle} className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-night-line" aria-label="থিম"><i className={`fa-solid ${theme === 'dark' ? 'fa-sun text-accent' : 'fa-moon'}`} /></button>
          {canAccessAdmin && <Link to="/admin" className="hidden sm:inline-flex items-center gap-2 px-3 py-2 rounded-md bg-brand text-white text-sm font-semibold hover:opacity-90"><i className="fa-solid fa-gauge-high" /> ড্যাশবোর্ড</Link>}
          <button onClick={() => setMobile(true)} className="lg:hidden w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-night-line" aria-label="মেনু"><i className="fa-solid fa-bars" /></button>
        </div>
      </div>
      <AnimatePresence>{search && <SearchBox onClose={() => setSearch(false)} />}</AnimatePresence>
      
    </header>
      {typeof document !== 'undefined' && createPortal(<AnimatePresence>
        {mobile && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeMobile} className="fixed inset-0 z-[100] bg-black/50" />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className="fixed inset-y-0 right-0 z-[101] flex h-[100dvh] max-h-[100dvh] w-[min(88vw,360px)] flex-col bg-white p-4 text-slate-800 shadow-2xl dark:bg-night-card dark:text-slate-100"
              role="dialog"
              aria-modal="true"
              aria-label="মোবাইল মেনু"
            >
              <div className="mb-3 flex shrink-0 items-center justify-between border-b border-slate-200 pb-3 dark:border-night-line">
                <span className="font-bold text-brand text-lg">মেনু</span>
                <button type="button" onClick={closeMobile} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-night-line" aria-label="মেনু বন্ধ করুন">
                  <i className="fa-solid fa-xmark text-xl" />
                </button>
              </div>
              <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label="মোবাইল নেভিগেশন">
                <Link to="/category/latest" onClick={closeMobile} className="block border-b border-slate-100 py-3 font-semibold dark:border-night-line">সর্বশেষ</Link>
                <Link to="/epaper" onClick={closeMobile} className="block border-b border-slate-100 py-3 font-semibold dark:border-night-line">ই-পেপার</Link>
                {canAccessAdmin && <Link to="/admin" onClick={closeMobile} className="flex items-center gap-2 border-b border-slate-100 py-3 font-semibold text-brand dark:border-night-line"><i className="fa-solid fa-gauge-high" /> ড্যাশবোর্ড</Link>}
                {categories.map((c) => (
                  <div key={c._id} className="border-b border-slate-100 dark:border-night-line">
                    <div className="flex items-center justify-between">
                      <Link to={catPath(c.slug)} onClick={closeMobile} className="flex-1 py-3 font-semibold">{c.name}</Link>
                      {c.subcategories?.length > 0 && <button type="button" aria-label={`${c.name} উপবিভাগ`} aria-expanded={openSub === c._id} className="p-3" onClick={() => setOpenSub(openSub === c._id ? null : c._id)}><i className={`fa-solid fa-chevron-down text-xs transition ${openSub === c._id ? 'rotate-180' : ''}`} /></button>}
                    </div>
                    {openSub === c._id && <div className="pb-2 pl-4">{c.subcategories.map((s) => <Link key={s._id} to={catPath(c.slug, s.slug)} onClick={closeMobile} className="block py-2 text-sm text-slate-600 dark:text-slate-300">{s.name}</Link>)}</div>}
                  </div>
                ))}
              </nav>
            </motion.aside>
          </>
        )}
      </AnimatePresence>, document.body)}
    </>
  );
}
