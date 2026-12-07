import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api.js';
import { Spinner, Badge, PageHead } from './ui.jsx';
import { bn, fmtDate } from '../utils/format.js';
import { useAuth } from '../contexts/AuthContext.jsx';
export default function Dashboard() {
  const { isSuper } = useAuth();
  const [s, setS] = useState(null);
  useEffect(() => { api.get('/admin/stats').then((r) => setS(r.data)); }, []);
  if (!s) return <Spinner />;
  const cards = [['মোট নিউজ', s.totalNews, 'fa-newspaper', 'text-brand'], ['প্রকাশিত নিউজ', s.published, 'fa-circle-check', 'text-emerald-500'], ['রিভিউ অপেক্ষমাণ', s.pending, 'fa-hourglass-half', 'text-amber-500'], ['ড্রাফট', s.draft, 'fa-file-pen', 'text-slate-500'], ['মোট ভিউ', s.totalViews, 'fa-eye', 'text-sky-500'], ['ক্যাটাগরি', s.categories, 'fa-folder-tree', 'text-brand'], ...(isSuper ? [['ইউজার', s.users, 'fa-users', 'text-violet-500']] : [])];
  const max = Math.max(1, ...s.top.map((t) => t.views));
  return (
    <>
      <PageHead title="ড্যাশবোর্ড"><Link to="/admin/news/new" className="btn-primary"><i className="fa-solid fa-plus" /> নতুন নিউজ</Link></PageHead>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">{cards.map(([l, v, i, c]) => <div key={l} className="card p-4"><i className={`fa-solid ${i} ${c} text-xl`} /><p className="text-2xl font-extrabold mt-2">{bn(v)}</p><p className="meta">{l}</p></div>)}</div>
      <div className="grid lg:grid-cols-3 gap-6 mt-6">
        <div className="card p-4 lg:col-span-2 overflow-x-auto"><h3 className="font-bold mb-3">সাম্প্রতিক নিউজ</h3>
          <table className="w-full text-sm"><tbody>{s.recent.map((n) => <tr key={n._id} className="border-t border-slate-100 dark:border-night-line"><td className="py-2 pr-2"><Link to={`/admin/news/${n._id}/edit`} className="hover:text-brand line-clamp-1">{n.title}</Link></td><td><Badge status={n.status} publishedAt={n.publishedAt} /></td><td className="meta text-right">{bn(n.views)} ভিউ</td></tr>)}</tbody></table>
        </div>
        <div className="card p-4"><h3 className="font-bold mb-3">সর্বাধিক পঠিত</h3>
          <div className="space-y-3">{s.top.map((t) => <div key={t._id}><p className="text-sm line-clamp-1">{t.title}</p><div className="h-2 bg-slate-100 dark:bg-night-line rounded mt-1"><div className="h-2 bg-brand rounded" style={{ width: `${(t.views / max) * 100}%` }} /></div></div>)}</div>
        </div>
        <div className="card p-4 lg:col-span-3"><h3 className="font-bold mb-3">সাম্প্রতিক কার্যক্রম</h3>
          <ul className="text-sm space-y-2">{s.activity.length ? s.activity.map((a) => <li key={a._id} className="flex justify-between gap-2"><span><b>{a.userName}</b> — {a.action}{a.target && `: ${a.target}`}</span><span className="meta shrink-0">{fmtDate(a.createdAt)}</span></li>) : <li className="meta">কোনো কার্যক্রম নেই</li>}</ul>
        </div>
      </div>
    </>
  );
}
