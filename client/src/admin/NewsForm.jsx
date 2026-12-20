import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../services/api.js';
import { auth } from '../services/firebase.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import MediaUploader from './MediaUploader.jsx';
import RichEditor from './RichEditor.jsx';
import { Spinner, PageHead, Field, Toggle, Badge, Confirm } from './ui.jsx';

const toLocalDateTime = (value) => { if (!value || new Date(value) <= new Date()) return ''; const d = new Date(value); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const EMPTY = { title: '', subtitle: '', slug: '', content: '', category: '', subcategory: '', keywords: [], media: null, authorDesignation: '', isFeatured: false, isBreaking: false, scheduledAt: '' };

export default function NewsForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { isSuper, profile } = useAuth();
  const isAdmin = profile?.role === 'admin' || isSuper;
  const [f, setF] = useState({ ...EMPTY, authorDesignation: profile.designation || '' });
  const [orig, setOrig] = useState(null);
  const [cats, setCats] = useState([]);
  const [kw, setKw] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(!id);
  const [del, setDel] = useState(false);
  const draftIdRef = useRef(id || null);
  const latestFormRef = useRef(f);
  const latestOrigRef = useRef(orig);
  const exitSaveStartedRef = useRef(false);
  const explicitActionRef = useRef(false);
  latestFormRef.current = f;
  latestOrigRef.current = orig;
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => { api.get('/admin/categories').then((r) => setCats(r.data.filter((c) => c.active))); }, []);
  useEffect(() => {
    if (!id) {
      draftIdRef.current = null;
      setOrig(null);
      setF({ ...EMPTY, authorDesignation: profile.designation || '' });
      setReady(true);
      setDel(false);
      return;
    }
    setReady(false);
    draftIdRef.current = id;
    api.get(`/admin/news/${id}`).then(({ data: n }) => {
      setOrig(n);
      setF({ title: n.title, subtitle: n.subtitle || '', slug: n.slug, content: n.content, category: n.category?._id || '', subcategory: n.subcategory || '', keywords: n.keywords || [], media: n.media || null, authorDesignation: n.authorDesignation || '', isFeatured: n.isFeatured, isBreaking: n.isBreaking, scheduledAt: toLocalDateTime(n.publishedAt) });
      setReady(true);
    }).catch(() => { toast.error('নিউজ পাওয়া যায়নি'); nav('/admin/news'); });
  }, [id]); // eslint-disable-line

  // Save unfinished work only when the editor is actually exited or the page unloads.
  // Never create a draft or navigate/reload while the reporter is still typing.
  useEffect(() => {
    const saveOnExit = async () => {
      const current = latestFormRef.current;
      const original = latestOrigRef.current;
      if (exitSaveStartedRef.current || explicitActionRef.current || original?.status === 'published' || original?.status === 'pending') return;
      const hasText = Boolean(current.title.trim() || current.content.replace(/<[^>]*>/g, '').trim());
      if (!hasText) return;
      exitSaveStartedRef.current = true;
      const snapshot = { ...current, id: draftIdRef.current || id || undefined };
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return;
        await fetch((import.meta.env.VITE_API_ORIGIN || '') + '/api/admin/news/autosave', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(snapshot),
          keepalive: true,
        });
      } catch {
        // The page may be closing; avoid interrupting the editor with an unload-time error.
      }
    };
    const onPageHide = () => { void saveOnExit(); };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      // Also cover in-app navigation away from the editor.
      void saveOnExit();
    };
  }, [id]);
  const subs = cats.find((c) => c._id === f.category)?.subcategories.filter((s) => s.active) || [];
  const addKw = () => { const k = kw.trim().replace(/,$/, ''); if (k && !f.keywords.includes(k)) set('keywords', [...f.keywords, k]); setKw(''); };

  const save = async (status, publishedAt, { quiet } = {}) => {
    if (!f.title.trim()) { toast.error('শিরোনাম আবশ্যক'); return null; }
    if (!f.category) { toast.error('ক্যাটাগরি নির্বাচন করুন'); return null; }
    explicitActionRef.current = true;
    setBusy(true);
    try {
      const scheduledAt = isAdmin && status === 'published' && f.scheduledAt ? new Date(f.scheduledAt).toISOString() : null;
      const body = { ...f, status, scheduledAt };
      const currentId = draftIdRef.current || id;
      const { data } = currentId ? await api.put(`/admin/news/${currentId}`, body) : await api.post('/admin/news', body);
      draftIdRef.current = data._id;
      latestOrigRef.current = data;
      setOrig(data);
      if (!quiet) toast.success(status === 'published' && scheduledAt && new Date(scheduledAt) > new Date() ? 'নির্ধারিত সময়ে প্রকাশের জন্য সংরক্ষিত' : status === 'published' ? 'প্রকাশিত হয়েছে' : status === 'pending' ? 'রিভিউর জন্য জমা হয়েছে' : 'ড্রাফট সংরক্ষিত');
      if (!id) nav(`/admin/news/${data._id}/edit`, { replace: true });
      setBusy(false);
      return data;
    } catch (e) { explicitActionRef.current = false; toast.error(errMsg(e)); setBusy(false); return null; }
  };
  const isLive = orig?.status === 'published';
  const publishNow = () => save('published', null);
  const submitForReview = () => save('pending', null);
  const preview = async () => { const d = await save(orig?.status || 'draft', null, { quiet: true }); if (d) window.open(`/admin/preview/${d._id}`, '_blank'); };
  const unpublish = async () => { await save('draft', null); };
  const remove = async () => { try { await api.delete(`/admin/news/${id}`); toast.success('মুছে ফেলা হয়েছে'); nav('/admin/news'); } catch (e) { toast.error(errMsg(e)); } };

  if (!ready) return <Spinner />;
  return (
    <>
      <PageHead title={id ? 'নিউজ সম্পাদনা' : 'নতুন নিউজ'}>
        <div className="flex items-center gap-2">
          {orig && <Badge status={orig.status} publishedAt={orig.publishedAt} />}
          <button type="button" onClick={() => nav('/admin/news/new')} className="btn-primary">
            <i className="fa-solid fa-plus" /> নতুন নিউজ
          </button>
        </div>
      </PageHead>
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
            {isAdmin && <Field label="প্রকাশের তারিখ ও সময়" hint="খালি রাখলে সঙ্গে সঙ্গে প্রকাশ হবে। নির্ধারিত সময়ে সার্ভার নিজে থেকেই নিউজ প্রকাশ করবে।"><input className="input" type="datetime-local" value={f.scheduledAt || ''} onChange={(e) => set('scheduledAt', e.target.value)} /></Field>}
            {isAdmin ? <button disabled={busy} onClick={publishNow} className="btn-primary w-full"><i className="fa-solid fa-paper-plane" /> {f.scheduledAt && new Date(f.scheduledAt) > new Date() ? 'সময়সূচি করে প্রকাশ' : isLive ? 'আপডেট করুন' : 'প্রকাশ করুন'}</button> : <button disabled={busy} onClick={submitForReview} className="btn-primary w-full"><i className="fa-solid fa-paper-plane" /> Submit for Review</button>}
            <div className="grid grid-cols-2 gap-2">
              <button disabled={busy || isLive} onClick={() => save('draft', null)} className="btn-ghost"><i className="fa-regular fa-floppy-disk" /> ড্রাফট</button>
              <button disabled={busy} onClick={preview} className="btn-ghost"><i className="fa-solid fa-eye" /> প্রিভিউ</button>
            </div>
            {id && <div className="flex gap-2 border-t border-slate-200 dark:border-night-line pt-3">
              {isAdmin && orig?.status === 'published' && <button disabled={busy} onClick={unpublish} className="btn-ghost flex-1"><i className="fa-solid fa-eye-slash" /> আনপাবলিশ</button>}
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
            {isAdmin && <div className="space-y-1"><Toggle checked={f.isFeatured} onChange={(v) => set('isFeatured', v)} label="ফিচার্ড (হোমপেজের প্রধান খবর)" /><br /><Toggle checked={f.isBreaking} onChange={(v) => set('isBreaking', v)} label="ব্রেকিং নিউজ টিকারে দেখান" /></div>}
          </div>
          <div className="card p-4"><h3 className="font-bold mb-3">থাম্বনেইল ছবি / ভিডিও</h3><MediaUploader value={f.media} onChange={(m) => set('media', m)} /></div>
        </div>
      </div>
      <Confirm open={del} onClose={() => setDel(false)} onYes={remove} text="এই নিউজ স্থায়ীভাবে মুছে ফেলা হবে।" />
    </>
  );
}
