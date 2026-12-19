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
  const cards = [['মোট নিউজ', s.totalNews, 'fa-newspaper', 'text-brand', '/admin/news'], ['প্রকাশিত নিউজ', s.published, 'fa-circle-check', 'text-emerald-500', '/admin/news?status=published'], ['রিভিউ অপেক্ষমাণ', s.pending, 'fa-hourglass-half', 'text-amber-500', '/admin/news?status=pending'], ['ড্রাফট', s.draft, 'fa-file-pen', 'text-slate-500', '/admin/news?status=draft'], ['মোট ভিউ', s.totalViews, 'fa-eye', 'text-sky-500', '/admin/news?sort=views'], ['ক্যাটাগরি', s.categories, 'fa-folder-tree', 'text-brand', '/admin/categories'], ...(isSuper ? [['ইউজার', s.users, 'fa-users', 'text-violet-500', '/admin/users']] : [])];
  const max = Math.max(1, ...s.top.map((t) => t.views));
  const dailyMax = Math.max(1, ...(s.dailyStats || []).map((d) => d.posts));
  const reporters = s.reporterPerformance || [];
  return (
    <>
      <PageHead title="ড্যাশবোর্ড"><Link to="/admin/news/new" className="btn-primary"><i className="fa-solid fa-plus" /> নতুন নিউজ</Link></PageHead>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">{cards.map(([l, v, i, c, to]) => <Link key={l} to={to} aria-label={`${l}: ${bn(v)} — সংশ্লিষ্ট পেজে যান`} className="card p-4 block transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:border-brand/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 cursor-pointer"><i className={`fa-solid ${i} ${c} text-xl`} /><p className="text-2xl font-extrabold mt-2">{bn(v)}</p><p className="meta">{l}</p></Link>)}</div>
      <div className="grid lg:grid-cols-3 gap-6 mt-6">
        <div className="card p-4 lg:col-span-2"><div className="flex items-center justify-between gap-2 mb-4"><h3 className="font-bold">দৈনিক প্রকাশনা ও ভিউ</h3><span className="meta">শেষ ৭ দিন</span></div>
          <div className="grid grid-cols-7 gap-2 items-end min-h-36">{(s.dailyStats || []).map((d) => <div key={d._id} className="text-center min-w-0"><div className="h-24 flex items-end justify-center"><div title={`${d.posts}টি নিউজ · ${d.views} ভিউ`} className="w-full max-w-8 bg-brand rounded-t-md" style={{ height: `${Math.max(5,d.posts/dailyMax*100)}%` }} /></div><p className="text-[10px] mt-2 text-slate-500">{new Date(d._id+'T12:00:00').toLocaleDateString('bn-BD',{day:'numeric',month:'short'})}</p><p className="text-xs font-semibold">{bn(d.posts)}</p></div>)}</div>
        </div>
        <div className="card p-4"><h3 className="font-bold mb-3">রিপোর্টার পারফরম্যান্স <span className="meta font-normal">(৩০ দিন)</span></h3>{reporters.length?<div className="space-y-3">{reporters.map(r=><div key={r._id} className="flex justify-between gap-2 text-sm"><span className="min-w-0 truncate">{r.name||'প্রতিনিধি'}</span><span className="shrink-0 font-semibold">{bn(r.posts)} নিউজ · {bn(r.views)} ভিউ</span></div>)}</div>:<p className="meta">এই সময়ে কোনো প্রতিনিধি নিউজ প্রকাশ করেননি।</p>}</div>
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
