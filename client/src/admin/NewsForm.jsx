import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import MediaUploader from './MediaUploader.jsx';
import RichEditor from './RichEditor.jsx';
import { Spinner, PageHead, Field, Toggle, Badge, Confirm } from './ui.jsx';
import { toDhakaInput, fromDhakaInput } from '../utils/format.js';

const EMPTY = { title: '', subtitle: '', slug: '', content: '', category: '', subcategory: '', keywords: [], media: null, authorDesignation: '', isFeatured: false, isBreaking: false };

export default function NewsForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { isSuper, profile } = useAuth();
  const [f, setF] = useState({ ...EMPTY, authorDesignation: profile.designation || '' });
  const [orig, setOrig] = useState(null);
  const [cats, setCats] = useState([]);
  const [kw, setKw] = useState('');
  const [when, setWhen] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(!id);
  const [del, setDel] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => { api.get('/admin/categories').then((r) => setCats(r.data.filter((c) => c.active))); }, []);
  useEffect(() => {
    if (!id) return;
    api.get(`/admin/news/${id}`).then(({ data: n }) => {
      setOrig(n);
      setF({ title: n.title, subtitle: n.subtitle || '', slug: n.slug, content: n.content, category: n.category._id, subcategory: n.subcategory || '', keywords: n.keywords || [], media: n.media || null, authorDesignation: n.authorDesignation || '', isFeatured: n.isFeatured, isBreaking: n.isBreaking });
      if (n.publishedAt && new Date(n.publishedAt) > new Date()) setWhen(toDhakaInput(n.publishedAt));
      setReady(true);
    }).catch(() => { toast.error('নিউজ পাওয়া যায়নি'); nav('/admin/news'); });
  }, [id]); // eslint-disable-line

  const subs = cats.find((c) => c._id === f.category)?.subcategories.filter((s) => s.active) || [];
  const addKw = () => { const k = kw.trim().replace(/,$/, ''); if (k && !f.keywords.includes(k)) set('keywords', [...f.keywords, k]); setKw(''); };

  const save = async (status, publishedAt, { quiet } = {}) => {
    if (!f.title.trim()) { toast.error('শিরোনাম আবশ্যক'); return null; }
    if (!f.category) { toast.error('ক্যাটাগরি নির্বাচন করুন'); return null; }
    setBusy(true);
    try {
      const body = { ...f, status, publishedAt };
      const { data } = id ? await api.put(`/admin/news/${id}`, body) : await api.post('/admin/news', body);
      setOrig(data);
      if (!quiet) toast.success(status === 'published' ? (new Date(data.publishedAt) > new Date() ? 'প্রকাশনা নির্ধারিত হয়েছে' : 'প্রকাশিত হয়েছে') : 'ড্রাফট সংরক্ষিত');
      if (!id) nav(`/admin/news/${data._id}/edit`, { replace: true });
      setBusy(false);
      return data;
    } catch (e) { toast.error(errMsg(e)); setBusy(false); return null; }
  };
  const isLive = orig?.status === 'published' && new Date(orig.publishedAt) <= new Date();
  const publishNow = () => save('published', isLive ? orig.publishedAt : new Date().toISOString());
  const schedule = () => {
    const iso = fromDhakaInput(when);
    if (!iso || new Date(iso) <= new Date()) return toast.error('ভবিষ্যতের সময় নির্বাচন করুন');
    save('published', iso);
  };
  const preview = async () => { const d = await save(orig?.status || 'draft', orig?.publishedAt || null, { quiet: true }); if (d) window.open(`/admin/preview/${d._id}`, '_blank'); };
  const unpublish = async () => { await save('draft', null); };
  const remove = async () => { try { await api.delete(`/admin/news/${id}`); toast.success('মুছে ফেলা হয়েছে'); nav('/admin/news'); } catch (e) { toast.error(errMsg(e)); } };

  if (!ready) return <Spinner />;
  return (
    <>
      <PageHead title={id ? 'নিউজ সম্পাদনা' : 'নতুন নিউজ'}>{orig && <Badge status={orig.status} publishedAt={orig.publishedAt} />}</PageHead>
      <div className="grid xl:grid-cols-[1fr_360px] gap-6">
        <div className="space-y-4 min-w-0">
          <div className="card p-4 space-y-4">
            <Field label="শিরোনাম *"><input className="input text-lg font-bold" value={f.title} onChange={(e) => set('title', e.target.value)} maxLength={300} /></Field>
            <Field label="উপ-শিরোনাম"><input className="input" value={f.subtitle} onChange={(e) => set('subtitle', e.target.value)} maxLength={400} /></Field>
            {id && <Field label="স্লাগ (URL)" hint="পরিবর্তন করলে পুরনো লিংক কাজ করবে না"><input className="input" value={f.slug} onChange={(e) => set('slug', e.target.value)} /></Field>}
          </div>
          <div className="card p-4"><label className="label">বিস্তারিত খবর</label><RichEditor value={f.content} onChange={(v) => set('content', v)} /></div>
        </div>
        <div className="space-y-4">
          <div className="card p-4 space-y-3">
            <h3 className="font-bold">প্রকাশনা</h3>
            <button disabled={busy} onClick={publishNow} className="btn-primary w-full"><i className="fa-solid fa-paper-plane" /> {isLive ? 'আপডেট করুন' : 'এখনই প্রকাশ করুন'}</button>
            <div className="grid grid-cols-2 gap-2">
              <button disabled={busy || isLive} onClick={() => save('draft', null)} className="btn-ghost" title={isLive ? 'প্রকাশিত নিউজ ড্রাফটে নিতে "আনপাবলিশ" ব্যবহার করুন' : ''}><i className="fa-regular fa-floppy-disk" /> ড্রাফট</button>
              <button disabled={busy} onClick={preview} className="btn-ghost"><i className="fa-solid fa-eye" /> প্রিভিউ</button>
            </div>
            <div className="border-t border-slate-200 dark:border-night-line pt-3">
              <label className="label">নির্ধারিত প্রকাশনা (ঢাকা সময়)</label>
              <input type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
              <button disabled={busy || !when} onClick={schedule} className="btn-ghost w-full mt-2"><i className="fa-regular fa-calendar-check" /> সময় নির্ধারণ করুন</button>
            </div>
            {id && <div className="flex gap-2 border-t border-slate-200 dark:border-night-line pt-3">
              {orig?.status === 'published' && <button disabled={busy} onClick={unpublish} className="btn-ghost flex-1"><i className="fa-solid fa-eye-slash" /> আনপাবলিশ</button>}
              <button onClick={() => setDel(true)} className="btn-ghost flex-1 text-red-600"><i className="fa-solid fa-trash" /> মুছুন</button>
            </div>}
          </div>
          <div className="card p-4 space-y-3">
            <Field label="ক্যাটাগরি *"><select className="input" value={f.category} onChange={(e) => setF((s) => ({ ...s, category: e.target.value, subcategory: '' }))}><option value="">নির্বাচন করুন</option>{cats.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></Field>
            {subs.length > 0 && <Field label="সাবক্যাটাগরি"><select className="input" value={f.subcategory} onChange={(e) => set('subcategory', e.target.value)}><option value="">— নেই —</option>{subs.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</select></Field>}
            <Field label="কীওয়ার্ড" hint="Enter বা কমা দিয়ে যোগ করুন">
              <div className="flex flex-wrap gap-1 mb-2">{f.keywords.map((k) => <span key={k} className="text-xs bg-slate-200 dark:bg-night-line px-2 py-1 rounded-full">{k} <button onClick={() => set('keywords', f.keywords.filter((x) => x !== k))}>×</button></span>)}</div>
              <input className="input" value={kw} onChange={(e) => setKw(e.target.value)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ',') && (e.preventDefault(), addKw())} onBlur={addKw} />
            </Field>
            <Field label="রিপোর্টারের পদবি"><input className="input" value={f.authorDesignation} onChange={(e) => set('authorDesignation', e.target.value)} placeholder="যেমন: ঢাকা জেলা প্রতিনিধি" /></Field>
            {isSuper && <div className="space-y-1"><Toggle checked={f.isFeatured} onChange={(v) => set('isFeatured', v)} label="ফিচার্ড (হোমপেজের প্রধান খবর)" /><br /><Toggle checked={f.isBreaking} onChange={(v) => set('isBreaking', v)} label="ব্রেকিং নিউজ টিকারে দেখান" /></div>}
          </div>
          <div className="card p-4"><h3 className="font-bold mb-3">থাম্বনেইল ছবি / ভিডিও</h3><MediaUploader value={f.media} onChange={(m) => set('media', m)} /></div>
        </div>
      </div>
      <Confirm open={del} onClose={() => setDel(false)} onYes={remove} text="এই নিউজ স্থায়ীভাবে মুছে ফেলা হবে।" />
    </>
  );
}
