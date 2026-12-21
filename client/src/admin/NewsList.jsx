import { useEffect, useState, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api, { errMsg } from '../services/api.js';
import { Spinner, Badge, PageHead, Confirm } from './ui.jsx';
import Pagination from '../components/Pagination.jsx';
import { useToast } from '../components/Toast.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { fmtDate, newsPath } from '../utils/format.js';
export default function NewsList() {
  const toast = useToast();
  const { isSuper, profile } = useAuth();
  const isAdmin = profile?.role === 'admin' || isSuper;
  const canEdit = (n) => isAdmin || (n.status !== 'published' && String(n.author) === String(profile?._id));
  const canDelete = (n) => isAdmin || (n.status !== 'published' && String(n.author) === String(profile?._id));
  const [d, setD] = useState(null);
  const [cats, setCats] = useState([]);
  const [reporters, setReporters] = useState([]);
  const location = useLocation();
  const [f, setF] = useState(() => {
    const params = new URLSearchParams(location.search);
    return { q: params.get('q') || '', status: params.get('status') || 'all', category: params.get('category') || '', author: params.get('author') || '', page: Math.max(1, Number(params.get('page')) || 1) };
  });
  const [del, setDel] = useState(null);
  const [selected, setSelected] = useState([]);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [trash, setTrash] = useState(false);
  const [permanent, setPermanent] = useState(null);
  const load = useCallback(() => api.get('/admin/news', { params: { ...f, status: f.status || 'all', trash: trash ? 'true' : undefined } }).then((r) => setD(r.data)), [f, trash]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => { api.get('/admin/categories').then((r) => setCats(r.data)); }, []);
  useEffect(() => { if (isAdmin) api.get('/admin/reporters').then((r) => setReporters(r.data)).catch(() => {}); }, [isAdmin]);
  const status = async (n, s) => { try { await api.patch(`/admin/news/${n._id}/status`, { status: s }); toast.success('আপডেট হয়েছে'); load(); } catch (e) { toast.error(errMsg(e)); } };
  const remove = async () => { try { await api.delete(`/admin/news/${del._id}`); toast.success('ট্র্যাশে পাঠানো হয়েছে'); setDel(null); load(); } catch (e) { toast.error(errMsg(e)); } };
  const restore = async (n) => { try { await api.patch(`/admin/news/${n._id}/restore`); toast.success('নিউজ ফিরিয়ে আনা হয়েছে'); load(); } catch (e) { toast.error(errMsg(e)); } };
  const removePermanent = async () => { try { await api.delete(`/admin/news/${permanent._id}/permanent`); toast.success('স্থায়ীভাবে মুছে ফেলা হয়েছে'); setPermanent(null); load(); } catch (e) { toast.error(errMsg(e)); } };
  const set = (k, v) => { setSelected([]); setF({ ...f, [k]: v, page: k === 'page' ? v : 1 }); };
  const selectable = (d?.items || []).filter(canDelete);
  const allSelected = selectable.length > 0 && selectable.every((n) => selected.includes(n._id));
  const toggleOne = (id) => setSelected((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  const toggleAll = () => setSelected(allSelected ? [] : selectable.map((n) => n._id));
  const bulkAction = async (action) => {
    if (!selected.length || bulkBusy) return;
    setBulkBusy(true);
    try {
      const { data } = await api.post('/admin/news/bulk', { action, ids: selected });
      setSelected([]);
      if (action === 'publish') toast.success(data.affected + 'টি নিউজ প্রকাশিত হয়েছে' + (data.skipped ? ', ' + data.skipped + 'টি বাদ গেছে' : ''));
      else toast.success(data.affected + 'টি নিউজ মুছে ফেলা হয়েছে');
      setBulkDeleteOpen(false);
      load();
    } catch (e) { toast.error(errMsg(e)); }
    finally { setBulkBusy(false); }
  };
  return (
    <>
      <PageHead title={trash ? 'ট্র্যাশ' : 'সব নিউজ'}><div className="flex gap-2"><button onClick={() => { setTrash((v) => !v); setSelected([]); setF((v) => ({ ...v, page: 1, status: 'all' })); }} className="btn-ghost"><i className={`fa-solid ${trash ? 'fa-newspaper' : 'fa-trash'}`} /> {trash ? 'সব নিউজ' : 'ট্র্যাশ'}</button>{!trash && <Link to="/admin/news/new" className="btn-primary"><i className="fa-solid fa-plus" /> নতুন</Link>}</div></PageHead>
      <div className={`card p-3 mb-4 grid gap-2 ${isAdmin ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
        <input className="input" placeholder="শিরোনাম খুঁজুন…" value={f.q} onChange={(e) => set('q', e.target.value)} />
        <select className="input" value={f.status} onChange={(e) => set('status', e.target.value)}><option value="all">সব অবস্থা</option><option value="pending">অনুমোদনের অপেক্ষায়</option><option value="published">প্রকাশিত</option><option value="draft">ড্রাফট</option></select>
        
        <select className="input" value={f.category} onChange={(e) => set('category', e.target.value)}><option value="">সব ক্যাটাগরি</option>{cats.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>
        {isAdmin && <select className="input" value={f.author} onChange={(e) => set('author', e.target.value)}><option value="">সব প্রতিনিধি</option>{reporters.map((r) => <option key={r._id} value={r._id}>{r.firstName} {r.lastName} ({r.totalPosts})</option>)}</select>}
      </div>
      {!d ? <Spinner /> : <>
        <div className="card p-3 mb-3 flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-slate-600 dark:text-slate-300">মোট নিউজ</span><strong className="text-xl">{d.allTotal}</strong></div>
        <div className="card overflow-x-auto">
          {selected.length > 0 && !trash && <div className="p-3 border-b border-slate-100 dark:border-night-line flex flex-wrap items-center gap-2">
            <strong className="text-sm">{selected.length}টি নির্বাচিত</strong>
            {isAdmin && <button disabled={bulkBusy} onClick={() => bulkAction('publish')} className="btn-primary !py-2"><i className="fa-solid fa-upload mr-1" /> নির্বাচিত প্রকাশ</button>}
            <button disabled={bulkBusy} onClick={() => setBulkDeleteOpen(true)} className="btn-ghost !py-2 text-red-600"><i className="fa-solid fa-trash mr-1" /> নির্বাচিত মুছুন</button>
            <button disabled={bulkBusy} onClick={() => setSelected([])} className="btn-ghost !py-2">বাতিল</button>
          </div>}
          <table className="w-full text-sm min-w-[700px]">
            <thead className="text-left bg-slate-50 dark:bg-night"><tr><th className="p-3"><input type="checkbox" aria-label="সব নিউজ নির্বাচন" checked={allSelected} onChange={toggleAll} disabled={!selectable.length} /></th><th className="p-3">শিরোনাম</th><th>ক্যাটাগরি</th><th>লেখক</th><th>অবস্থা</th><th>সময়</th><th className="text-right p-3">অ্যাকশন</th></tr></thead>
            <tbody>{d.items.map((n) => (
              <tr key={n._id} className="border-t border-slate-100 dark:border-night-line">
                <td className="p-3"><input type="checkbox" aria-label={n.title + ' নির্বাচন'} checked={selected.includes(n._id)} onChange={() => toggleOne(n._id)} disabled={!canDelete(n)} /></td>
                <td className="p-3 max-w-xs">{canEdit(n) ? <Link to={`/admin/news/${n._id}/edit`} className="font-semibold hover:text-brand line-clamp-2">{n.title}</Link> : <span className="font-semibold line-clamp-2">{n.title}</span>}{n.isDemo && <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 rounded ml-1">ডেমো</span>}</td>
                <td>{n.category?.name}</td><td>{n.authorName}</td><td><Badge status={n.status} publishedAt={n.publishedAt} /></td><td className="meta">{fmtDate(n.publishedAt || n.updatedAt)}</td>
                <td className="p-3 text-right whitespace-nowrap space-x-1">
                  {n.status === 'published' && <a href={newsPath(n.slug)} target="_blank" rel="noreferrer" title="দেখুন" className="btn-ghost !p-2"><i className="fa-solid fa-eye" /></a>}
                  {canEdit(n) && <Link to={`/admin/news/${n._id}/edit`} title="সম্পাদনা" className="btn-ghost !p-2"><i className="fa-solid fa-pen" /></Link>}
                  {isAdmin && (n.status === 'published' ? <button title="আনপাবলিশ" onClick={() => status(n, 'draft')} className="btn-ghost !p-2"><i className="fa-solid fa-eye-slash" /></button> : <button title="প্রকাশ" onClick={() => status(n, 'published')} className="btn-ghost !p-2"><i className="fa-solid fa-upload" /></button>)}
                  {trash ? <><button title="ফিরিয়ে আনুন" onClick={() => restore(n)} className="btn-ghost !p-2 text-emerald-600"><i className="fa-solid fa-rotate-left" /></button><button title="স্থায়ীভাবে মুছুন" onClick={() => setPermanent(n)} className="btn-ghost !p-2 text-red-600"><i className="fa-solid fa-trash" /></button></> : canDelete(n) && <button title="ট্র্যাশে পাঠান" onClick={() => setDel(n)} className="btn-ghost !p-2 text-red-600"><i className="fa-solid fa-trash" /></button>}
                </td>
              </tr>))}</tbody>
          </table>
          {d.items.length === 0 && <p className="p-8 text-center text-slate-500">কোনো নিউজ পাওয়া যায়নি</p>}
        </div>
      </>}
      {d && <Pagination page={d.page} pages={d.pages} onChange={(p) => set('page', p)} />}
      <Confirm open={!!del} onClose={() => setDel(null)} onYes={remove} text={`“${del?.title}” ট্র্যাশে পাঠানো হবে। ৩০ দিনের মধ্যে ফিরিয়ে আনা যাবে।`} />
      <Confirm open={!!permanent} onClose={() => setPermanent(null)} onYes={removePermanent} text={`“${permanent?.title}” স্থায়ীভাবে মুছে ফেলা হবে। এটি আর ফিরিয়ে আনা যাবে না।`} />
      <Confirm open={bulkDeleteOpen} onClose={() => setBulkDeleteOpen(false)} onYes={() => bulkAction('delete')} text={selected.length + 'টি নির্বাচিত নিউজ স্থায়ীভাবে মুছে ফেলা হবে। এই কাজটি ফিরিয়ে আনা যাবে না।'} />
      </>
  );
}
