import { useEffect, useState } from 'react';
import api, { errMsg, asset } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';
import { useSite } from '../contexts/SiteContext.jsx';
import { Spinner, Field, Toggle, PageHead } from './ui.jsx';
import { uploadFile } from './uploadFile.js';

function useSetting(key) {
  const toast = useToast(); const { reload } = useSite();
  const [v, setV] = useState(null); const [cats, setCats] = useState([]);
  useEffect(() => { api.get('/admin/settings').then((r) => setV(r.data[key])); api.get('/admin/categories').then((r) => setCats(r.data)); }, [key]);
  const save = async () => { try { const { data } = await api.put(`/admin/settings/${key}`, { value: v }); setV(data); reload(); toast.success('সংরক্ষিত হয়েছে'); } catch (e) { toast.error(errMsg(e)); } };
  return { v, setV, save, cats };
}
const SaveBar = ({ save }) => <div className="mt-4"><button className="btn-primary" onClick={save}><i className="fa-regular fa-floppy-disk" /> সংরক্ষণ</button></div>;

const ICONS = [['Facebook', 'fa-brands fa-facebook-f'], ['YouTube', 'fa-brands fa-youtube'], ['X (Twitter)', 'fa-brands fa-x-twitter'], ['Instagram', 'fa-brands fa-instagram'], ['TikTok', 'fa-brands fa-tiktok'], ['LinkedIn', 'fa-brands fa-linkedin-in'], ['Telegram', 'fa-brands fa-telegram'], ['WhatsApp', 'fa-brands fa-whatsapp'], ['ইমেইল', 'fa-solid fa-envelope'], ['ওয়েবসাইট', 'fa-solid fa-globe']];
export function SocialSettings() {
  const { v, setV, save } = useSetting('social');
  if (!v) return <Spinner />;
  const upd = (i, k, val) => setV(v.map((x, j) => (j === i ? { ...x, [k]: val } : x)));
  return (<>
    <PageHead title="সোশ্যাল লিংক"><button className="btn-primary" onClick={() => setV([...v, { platform: 'Facebook', url: '', icon: ICONS[0][1], active: true }])}><i className="fa-solid fa-plus" /> যোগ করুন</button></PageHead>
    <div className="space-y-3">{v.map((l, i) => (
      <div key={i} className="card p-3 grid gap-2 sm:grid-cols-[170px_1fr_auto_auto] items-center">
        <select className="input" value={l.icon} onChange={(e) => { upd(i, 'icon', e.target.value); upd(i, 'platform', ICONS.find((x) => x[1] === e.target.value)?.[0] || l.platform); }}>{ICONS.map(([n, c]) => <option key={c} value={c}>{n}</option>)}</select>
        <input className="input" placeholder="https://… বা mailto:…" value={l.url} onChange={(e) => upd(i, 'url', e.target.value)} />
        <Toggle checked={l.active} onChange={(x) => upd(i, 'active', x)} label="সক্রিয়" />
        <button className="btn-ghost !p-2 text-red-600" onClick={() => setV(v.filter((_, j) => j !== i))}><i className="fa-solid fa-trash" /></button>
      </div>))}</div>
    <SaveBar save={save} />
  </>);
}
export function FooterSettings() {
  const { v, setV, save, cats } = useSetting('footer');
  if (!v) return <Spinner />;
  const set = (k, x) => setV({ ...v, [k]: x });
  const has = (s) => v.importantCategories.includes(s);
  return (<>
    <PageHead title="ফুটার সেটিংস" />
    <div className="card p-4 grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><Field label="সংক্ষিপ্ত বিবরণ"><textarea rows={3} className="input" value={v.description} onChange={(e) => set('description', e.target.value)} /></Field></div>
      <Field label="ইমেইল"><input className="input" value={v.email} onChange={(e) => set('email', e.target.value)} /></Field>
      <Field label="ফোন"><input className="input" value={v.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
      <div className="sm:col-span-2"><Field label="ঠিকানা"><input className="input" value={v.address} onChange={(e) => set('address', e.target.value)} /></Field></div>
      <div className="sm:col-span-2"><Field label="কপিরাইট টেক্সট"><input className="input" value={v.copyright} onChange={(e) => set('copyright', e.target.value)} /></Field></div>
      <div className="sm:col-span-2"><label className="label">ফুটারে গুরুত্বপূর্ণ ক্যাটাগরি (কিছু না বাছলে প্রথম ৮টি)</label><div className="flex flex-wrap gap-3">{cats.map((c) => <Toggle key={c._id} checked={has(c.slug)} onChange={(on) => set('importantCategories', on ? [...v.importantCategories, c.slug] : v.importantCategories.filter((s) => s !== c.slug))} label={c.name} />)}</div></div>
    </div>
    <SaveBar save={save} />
  </>);
}
export function EditorialSettings() {
  const { v, setV, save } = useSetting('editorial');
  if (!v) return <Spinner />;
  const upd = (i, k, x) => setV(v.map((e, j) => (j === i ? { ...e, [k]: x } : e)));
  return (<>
    <PageHead title="সম্পাদকীয় তথ্য"><button className="btn-primary" onClick={() => setV([...v, { title: '', name: '', designation: '' }])}><i className="fa-solid fa-plus" /> যোগ করুন</button></PageHead>
    <div className="space-y-3">{v.map((e, i) => (
      <div key={i} className="card p-3 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <input className="input" placeholder="পদ (যেমন: সম্পাদক)" value={e.title} onChange={(x) => upd(i, 'title', x.target.value)} />
        <input className="input" placeholder="নাম" value={e.name} onChange={(x) => upd(i, 'name', x.target.value)} />
        <input className="input" placeholder="Designation (ঐচ্ছিক)" value={e.designation} onChange={(x) => upd(i, 'designation', x.target.value)} />
        <button className="btn-ghost !p-2 text-red-600" onClick={() => setV(v.filter((_, j) => j !== i))}><i className="fa-solid fa-trash" /></button>
      </div>))}</div>
    <SaveBar save={save} />
  </>);
}
export function SiteSettings() {
  const toast = useToast();
  const { v, setV, save, cats } = useSetting('site');
  if (!v) return <Spinner />;
  const set = (k, x) => setV({ ...v, [k]: x });
  const up = async (k, file) => { if (!file) return; try { const r = await uploadFile(file); set(k, r.url); } catch (e) { toast.error(errMsg(e)); } };
  const on = (s) => v.homeSections.includes(s);
  return (<>
    <PageHead title="ওয়েবসাইট সেটিংস" />
    <div className="card p-4 grid gap-4 sm:grid-cols-2">
      <Field label="সাইটের নাম"><input className="input" value={v.siteName} onChange={(e) => set('siteName', e.target.value)} /></Field>
      <Field label="ট্যাগলাইন"><input className="input" value={v.tagline} onChange={(e) => set('tagline', e.target.value)} /></Field>
      <div className="sm:col-span-2"><Field label="SEO বিবরণ"><textarea rows={2} className="input" value={v.description} onChange={(e) => set('description', e.target.value)} /></Field></div>
      {[['logoUrl', 'লোগো (ফাঁকা = ডিফল্ট)'], ['ogImage', 'ডিফল্ট শেয়ার ইমেজ']].map(([k, l]) => (
        <Field key={k} label={l}><div className="flex items-center gap-3">{v[k] && <img src={asset(v[k])} className="h-12 w-12 object-contain rounded" alt="" />}<input type="file" accept="image/*" onChange={(e) => up(k, e.target.files[0])} className="text-sm" />{v[k] && <button className="text-red-600 text-sm" onClick={() => set(k, '')}>সরান</button>}</div></Field>))}
      <div className="sm:col-span-2"><Toggle checked={v.showTicker} onChange={(x) => set('showTicker', x)} label="ব্রেকিং নিউজ টিকার দেখান" /></div>
      <div className="sm:col-span-2"><label className="label">হোমপেজে যে ক্যাটাগরি সেকশন দেখাবে</label><div className="flex flex-wrap gap-3">{cats.map((c) => <Toggle key={c._id} checked={on(c.slug)} onChange={(x) => set('homeSections', x ? [...v.homeSections, c.slug] : v.homeSections.filter((s) => s !== c.slug))} label={c.name} />)}</div></div>
    </div>
    <SaveBar save={save} />
  </>);
}
export function AdsSettings() {
  const toast = useToast(); const { reload } = useSite();
  const [ads, setAds] = useState(null);
  const [f, setF] = useState({ title: '', imageUrl: '', link: '', position: 'sidebar' });
  const load = () => api.get('/admin/ads').then((r) => setAds(r.data));
  useEffect(() => { load(); }, []);
  const add = async () => { try { await api.post('/admin/ads', f); setF({ title: '', imageUrl: '', link: '', position: 'sidebar' }); toast.success('যোগ হয়েছে'); load(); reload(); } catch (e) { toast.error(errMsg(e)); } };
  if (!ads) return <Spinner />;
  return (<>
    <PageHead title="বিজ্ঞাপন" />
    <div className="card p-4 grid gap-3 sm:grid-cols-2 mb-4">
      <Field label="শিরোনাম"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="অবস্থান"><select className="input" value={f.position} onChange={(e) => setF({ ...f, position: e.target.value })}><option value="sidebar">সাইডবার</option><option value="inline">হোমপেজ ইনলাইন</option><option value="article-inline">সংবাদের বিস্তারিতের মাঝে</option><option value="header">হেডার</option></select></Field>
      <Field label="লিংক (ঐচ্ছিক)"><input className="input" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} /></Field>
      <Field label="ব্যানার ছবি (JPG, PNG, WebP, GIF)"><input type="file" accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif" className="text-sm" onChange={async (e) => { const file = e.target.files[0]; e.target.value = ''; if (!file) return; if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) { toast.error('শুধু JPG, PNG, WebP অথবা GIF ফাইল আপলোড করুন'); return; } if (file.size > 10 * 1024 * 1024) { toast.error('ছবির সাইজ ১০MB-এর বেশি হতে পারবে না'); return; } try { const r = await uploadFile(file); setF((current) => ({ ...current, imageUrl: r.url })); } catch (x) { toast.error(errMsg(x)); } }} />{f.imageUrl && <img src={asset(f.imageUrl)} className="h-16 mt-2 rounded object-contain" alt="বিজ্ঞাপনের ব্যানার প্রিভিউ" />}<p className="meta mt-1">সর্বোচ্চ ১০MB। GIF-এর animation অক্ষত থাকবে।</p></Field>
      <div><button className="btn-primary" onClick={add}>যোগ করুন</button></div>
    </div>
    <div className="space-y-2">{ads.map((a) => (
      <div key={a._id} className="card p-3 flex items-center gap-3"><img src={asset(a.imageUrl)} className="h-12 w-24 object-cover rounded" alt="" /><div className="flex-1"><b>{a.title}</b> <span className="meta">({a.position})</span></div>
        <Toggle checked={a.active} onChange={async (x) => { await api.put(`/admin/ads/${a._id}`, { active: x }); load(); reload(); }} label="সক্রিয়" />
        <button className="btn-ghost !p-2 text-red-600" onClick={async () => { await api.delete(`/admin/ads/${a._id}`); load(); reload(); }}><i className="fa-solid fa-trash" /></button></div>))}</div>
  </>);
}
