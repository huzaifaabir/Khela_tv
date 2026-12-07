import { useEffect, useState } from 'react';
import api, { errMsg } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';
import { useSite } from '../contexts/SiteContext.jsx';
import { Spinner, Modal, Confirm, Field, Toggle, PageHead } from './ui.jsx';

export default function Categories({ mode }) {
  const toast = useToast();
  const { reload } = useSite();
  const [cats, setCats] = useState(null);
  const [form, setForm] = useState(null); // {cat?, sub?, data}
  const [del, setDel] = useState(null);
  const [reassign, setReassign] = useState('');
  const load = () => api.get('/admin/categories').then((r) => setCats(r.data));
  useEffect(() => { load(); }, []);
  const done = (msg) => { toast.success(msg); load(); reload(); };
  const fail = (e) => toast.error(errMsg(e));

  const save = async () => {
    const { cat, sub, data } = form;
    try {
      if (sub !== undefined) { // subcategory
        if (sub?._id) await api.put(`/admin/categories/${cat._id}/subs/${sub._id}`, data); else await api.post(`/admin/categories/${cat._id}/subs`, data);
      } else if (cat?._id) await api.put(`/admin/categories/${cat._id}`, data); else await api.post('/admin/categories', data);
      setForm(null); done('সংরক্ষিত হয়েছে');
    } catch (e) { fail(e); }
  };
  const move = async (i, d) => {
    const ids = cats.map((c) => c._id); const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setCats(ids.map((id) => cats.find((c) => c._id === id)));
    try { await api.post('/admin/categories/reorder', { ids }); reload(); } catch (e) { fail(e); load(); }
  };
  const toggle = async (c, sub) => { try { sub ? await api.put(`/admin/categories/${c._id}/subs/${sub._id}`, { active: !sub.active }) : await api.put(`/admin/categories/${c._id}`, { active: !c.active }); done('আপডেট হয়েছে'); } catch (e) { fail(e); } };
  const remove = async () => {
    try {
      if (del.sub) await api.delete(`/admin/categories/${del.cat._id}/subs/${del.sub._id}`);
      else await api.delete(`/admin/categories/${del.cat._id}`, { params: reassign ? { reassignTo: reassign } : {} });
      setDel(null); setReassign(''); done('মুছে ফেলা হয়েছে');
    } catch (e) { if (e.response?.status === 409 && e.response.data.count) setDel({ ...del, count: e.response.data.count, msg: e.response.data.message }); else fail(e); }
  };
  if (!cats) return <Spinner />;
  const openCat = (cat) => setForm({ cat, data: cat ? { name: cat.name, slug: cat.slug, description: cat.description, active: cat.active } : { name: '', slug: '', description: '', active: true } });
  const openSub = (cat, sub) => setForm({ cat, sub: sub || null, data: sub ? { name: sub.name, slug: sub.slug, description: sub.description, active: sub.active } : { name: '', slug: '', description: '', active: true } });

  return (
    <>
      <PageHead title={mode === 'cats' ? 'ক্যাটাগরি ব্যবস্থাপনা' : 'সাবক্যাটাগরি ব্যবস্থাপনা'}>{mode === 'cats' && <button className="btn-primary" onClick={() => openCat(null)}><i className="fa-solid fa-plus" /> নতুন ক্যাটাগরি</button>}</PageHead>
      <div className="space-y-3">
        {cats.map((c, i) => (
          <div key={c._id} className="card p-4">
            <div className="flex items-center gap-3 flex-wrap">
              {mode === 'cats' && <div className="flex flex-col"><button disabled={i === 0} onClick={() => move(i, -1)} className="text-xs disabled:opacity-30"><i className="fa-solid fa-chevron-up" /></button><button disabled={i === cats.length - 1} onClick={() => move(i, 1)} className="text-xs disabled:opacity-30"><i className="fa-solid fa-chevron-down" /></button></div>}
              <div className="flex-1 min-w-0"><p className="font-bold">{c.name} <span className="meta">/{c.slug}</span> {!c.active && <span className="text-xs bg-slate-200 dark:bg-night-line px-2 rounded">নিষ্ক্রিয়</span>}</p>{c.description && <p className="meta">{c.description}</p>}</div>
              {mode === 'cats' ? <div className="flex gap-1">
                <Toggle checked={c.active} onChange={() => toggle(c)} label="সক্রিয়" />
                <button className="btn-ghost !p-2" onClick={() => openCat(c)}><i className="fa-solid fa-pen" /></button>
                <button className="btn-ghost !p-2 text-red-600" onClick={() => { setReassign(''); setDel({ cat: c }); }}><i className="fa-solid fa-trash" /></button>
              </div> : <button className="btn-primary !py-1.5" onClick={() => openSub(c)}><i className="fa-solid fa-plus" /> সাবক্যাটাগরি</button>}
            </div>
            {mode === 'subs' && <div className="mt-3 space-y-2">{c.subcategories.length === 0 && <p className="meta">কোনো সাবক্যাটাগরি নেই</p>}
              {c.subcategories.map((s) => <div key={s._id} className="flex items-center gap-2 pl-4 border-l-2 border-brand/40"><span className="flex-1">{s.name} <span className="meta">/{s.slug}</span></span><Toggle checked={s.active} onChange={() => toggle(c, s)} label="সক্রিয়" /><button className="btn-ghost !p-2" onClick={() => openSub(c, s)}><i className="fa-solid fa-pen" /></button><button className="btn-ghost !p-2 text-red-600" onClick={() => setDel({ cat: c, sub: s })}><i className="fa-solid fa-trash" /></button></div>)}</div>}
          </div>
        ))}
      </div>
      <Modal open={!!form} onClose={() => setForm(null)} title={form?.sub !== undefined ? `সাবক্যাটাগরি (${form.cat.name})` : form?.cat ? 'ক্যাটাগরি সম্পাদনা' : 'নতুন ক্যাটাগরি'}>
        {form && <div className="space-y-3">
          <Field label="নাম *"><input className="input" value={form.data.name} onChange={(e) => setForm({ ...form, data: { ...form.data, name: e.target.value } })} /></Field>
          <Field label="স্লাগ" hint="ফাঁকা রাখলে নাম থেকে তৈরি হবে"><input className="input" value={form.data.slug} onChange={(e) => setForm({ ...form, data: { ...form.data, slug: e.target.value } })} /></Field>
          <Field label="বিবরণ"><textarea className="input" rows={2} value={form.data.description} onChange={(e) => setForm({ ...form, data: { ...form.data, description: e.target.value } })} /></Field>
          <Toggle checked={form.data.active} onChange={(v) => setForm({ ...form, data: { ...form.data, active: v } })} label="সক্রিয়" />
          <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setForm(null)}>বাতিল</button><button className="btn-primary" onClick={save}>সংরক্ষণ</button></div>
        </div>}
      </Modal>
      <Confirm open={!!del} onClose={() => setDel(null)} onYes={remove} text={del?.msg || `“${del?.sub?.name || del?.cat.name}” মুছে ফেলা হবে।`}>
        {del?.count > 0 && <select className="input" value={reassign} onChange={(e) => setReassign(e.target.value)}><option value="">— নিউজ সরানোর ক্যাটাগরি —</option>{cats.filter((c) => c._id !== del.cat._id).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>}
      </Confirm>
    </>
  );
}
