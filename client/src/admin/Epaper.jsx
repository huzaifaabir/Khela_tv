import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../services/api.js';

const yesterdayDhaka = () => {
  const d = new Date(Date.now() - 86400000);
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const v = Object.fromEntries(p.map(x => [x.type, x.value]));
  return `${v.year}-${v.month}-${v.day}`;
};
const dateLabel = (d) => new Date(d + 'T12:00:00+06:00').toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });

export default function EpaperAdmin() {
  const [date, setDate] = useState(yesterdayDhaka());
  const [issues, setIssues] = useState([]);
  const [issue, setIssue] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const refresh = () => api.get('/admin/epaper').then(r => setIssues(r.data)).catch(e => setMessage(errMsg(e)));
  useEffect(() => { refresh(); }, []);
  const generate = async () => {
    setBusy(true); setMessage('');
    try { const r = await api.post('/admin/epaper/generate', { date }); setIssue(r.data.issue); setMessage(r.data.message); await refresh(); }
    catch (e) { setMessage(errMsg(e)); } finally { setBusy(false); }
  };
  const openIssue = async (d) => {
    setBusy(true);
    try { const r = await api.get(`/admin/epaper/${d}`); setIssue(r.data); setDate(d); }
    catch (e) { setMessage(errMsg(e)); } finally { setBusy(false); }
  };
  const publish = async () => {
    if (!issue || !window.confirm('এই E-Paper প্রকাশ করবেন? প্রকাশের পর পাঠকরা দেখতে পারবেন।')) return;
    setBusy(true);
    try { const r = await api.patch(`/admin/epaper/${issue.date}/publish`); setIssue(r.data.issue); setMessage(r.data.message); await refresh(); }
    catch (e) { setMessage(errMsg(e)); } finally { setBusy(false); }
  };
  return <div className="max-w-6xl mx-auto space-y-5">
    <div><h1 className="text-2xl font-extrabold">E-Paper ম্যানেজমেন্ট</h1><p className="text-sm text-slate-500 mt-1">আগের দিনের প্রকাশিত সংবাদ দিয়ে সর্বোচ্চ ৬ পৃষ্ঠার E-Paper তৈরি, Preview ও Publish করুন।</p></div>
    {message && <div className="p-3 rounded-lg bg-slate-100 dark:bg-night-line text-sm">{message}</div>}
    <section className="card p-4 sm:p-5"><h2 className="font-bold mb-3">নতুন E-Paper তৈরি</h2><div className="flex flex-wrap gap-3 items-end"><label className="text-sm font-semibold">সংবাদের তারিখ<input type="date" className="input mt-1" value={date} onChange={e=>setDate(e.target.value)} /></label><button disabled={busy || !date} onClick={generate} className="btn-primary disabled:opacity-50">{busy ? 'প্রস্তুত হচ্ছে…' : <><i className="fa-solid fa-wand-magic-sparkles mr-2" />Generate E-Paper</>}</button></div></section>
    {issue && <section className="card p-4 sm:p-5 space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-bold text-lg">{dateLabel(issue.date)}</h2><p className="text-sm text-slate-500">{issue.pages?.length || 0} পৃষ্ঠা · {issue.pages?.reduce((n,p)=>n+p.articles.length,0) || 0}টি সংবাদ · {issue.status === 'published' ? 'প্রকাশিত' : 'ড্রাফট'}</p></div><div className="flex gap-2">{issue.status !== 'published' && <button disabled={busy} onClick={publish} className="btn-primary">Publish করুন</button>}{issue.status === 'published' ? <Link to={`/epaper/${issue.date}/1`} target="_blank" className="btn-ghost">Preview</Link> : <span className="btn-ghost opacity-50 cursor-not-allowed">Publish-এর পর Preview</span>}</div></div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{issue.pages?.map(p=><div key={p.pageNumber} className="border border-slate-200 dark:border-night-line rounded-lg p-3"><div className="font-bold text-sm mb-2">পৃষ্ঠা {p.pageNumber} · {p.articles.length}টি সংবাদ</div>{p.articles.map(a=><article key={a.slug} className="py-2 border-t border-slate-100 dark:border-night-line">{a.image && <img src={a.image} alt="" className="w-full h-24 object-cover rounded mb-1" />}<h3 className="text-xs font-bold leading-snug">{a.title}</h3><p className="text-[11px] leading-5 mt-1 text-slate-500">{a.excerpt}</p></article>)}</div>)}</div>
    </section>}
    <section className="card p-4"><h2 className="font-bold mb-3">আগের E-Paper</h2>{issues.length ? <div className="divide-y divide-slate-100 dark:divide-night-line">{issues.map(x=><div key={x.date} className="py-3 flex items-center justify-between gap-3"><div><div className="font-semibold">{dateLabel(x.date)}</div><div className="text-xs text-slate-500">{x.pageCount} পৃষ্ঠা · {x.status === 'published' ? 'প্রকাশিত' : 'ড্রাফট'}</div></div><button onClick={()=>openIssue(x.date)} className="btn-ghost text-xs">খুলুন</button></div>)}</div> : <p className="text-sm text-slate-500">এখনো E-Paper তৈরি হয়নি।</p>}</section>
  </div>;
}
