import { Link } from 'react-router-dom';
import { useSite } from '../contexts/SiteContext.jsx';
import { asset } from '../services/api.js';
import { catPath } from '../utils/format.js';
export default function Footer() {
  const { settings: s, categories } = useSite();
  if (!s) return null;
  const f = s.footer;
  const important = f.importantCategories?.length ? categories.filter((c) => f.importantCategories.includes(c.slug)) : categories.slice(0, 8);
  const editors = s.editorial.filter((e) => e.name);
  return (
    <footer className="bg-ink text-slate-300 mt-12 no-print">
      <div className="max-w-7xl mx-auto px-4 py-10 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <img src={s.site.logoUrl ? asset(s.site.logoUrl) : '/logo.png'} alt="Khela.tv" className="h-16 w-16 mb-3" />
          <p className="text-sm leading-relaxed">{f.description}</p>
          <div className="flex gap-2 mt-4">
            {s.social.map((l, i) => <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" aria-label={l.platform} className="w-9 h-9 rounded-full bg-white/10 hover:bg-brand flex items-center justify-center transition"><i className={l.icon} /></a>)}
          </div>
        </div>
        <div><h4 className="font-bold text-white mb-3">গুরুত্বপূর্ণ বিভাগ</h4><ul className="space-y-1.5 text-sm">{important.map((c) => <li key={c._id}><Link to={catPath(c.slug)} className="hover:text-white">{c.name}</Link></li>)}</ul></div>
        <div><h4 className="font-bold text-white mb-3">সম্পাদনা ও ব্যবস্থাপনা</h4><ul className="space-y-1.5 text-sm">{editors.length ? editors.map((e, i) => <li key={i}>{e.title}: <span className="text-white">{e.name}</span>{e.designation && <span className="text-xs"> ({e.designation})</span>}</li>) : <li className="text-slate-500">—</li>}</ul></div>
        <div><h4 className="font-bold text-white mb-3">যোগাযোগ</h4><ul className="space-y-1.5 text-sm">
          {f.email && <li><i className="fa-solid fa-envelope w-5" /> <a href={`mailto:${f.email}`}>{f.email}</a></li>}
          {f.phone && <li><i className="fa-solid fa-phone w-5" /> {f.phone}</li>}
          {f.address && <li><i className="fa-solid fa-location-dot w-5" /> {f.address}</li>}
        </ul></div>
      </div>
      <div className="border-t border-white/10 text-center text-xs py-4">{f.copyright}</div>
    </footer>
  );
}
