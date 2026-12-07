import { useEffect, useState } from 'react';
import api, { asset, errMsg } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';
import { Field, PageHead, Spinner } from './ui.jsx';
import { uploadFile } from './uploadFile.js';

export default function PhotoCardSettings() {
  const toast = useToast();
  const [value, setValue] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/admin/settings').then(({ data }) => setValue(data.photoCard || {})).catch((e) => toast.error(errMsg(e))); }, []);
  const set = (key, val) => setValue((v) => ({ ...v, [key]: val }));
  const upload = async (key, file) => {
    if (!file) return;
    setBusy(true);
    try { const result = await uploadFile(file); set(key, result.url); toast.success('আপলোড সম্পন্ন'); }
    catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };
  const save = async () => {
    setBusy(true);
    try { const { data } = await api.put('/admin/settings/photocard', { value }); setValue(data); toast.success('ফটোকার্ড সেটিংস সংরক্ষিত হয়েছে'); }
    catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };
  if (!value) return <Spinner />;
  return <>
    <PageHead title="ফটোকার্ড ডিজাইন সেটিংস" />
    <div className="card p-4 space-y-5 max-w-3xl">
      <Field label="ফটোকার্ড ব্যাকগ্রাউন্ড">
        <div className="flex flex-wrap items-center gap-3">
          {value.backgroundUrl && <img src={asset(value.backgroundUrl)} className="w-36 h-24 object-cover rounded-lg border" alt="Background preview" />}
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => upload('backgroundUrl', e.target.files[0])} className="text-sm" />
          {value.backgroundUrl && <button className="text-sm text-red-600" onClick={() => set('backgroundUrl', '')}>ব্যাকগ্রাউন্ড সরান</button>}
        </div>
        <p className="meta mt-1">JPG, PNG অথবা WEBP ফাইল আপলোড করুন। ফাঁকা রাখলে ডিফল্ট গ্রেডিয়েন্ট ব্যবহার হবে।</p>
      </Field>
      <Field label="তারিখের অবস্থান">
        <select className="input max-w-xs" value={value.datePosition || 'center'} onChange={(e) => set('datePosition', e.target.value)}>
          <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
        </select>
      </Field>
      <Field label="লোগোর অবস্থান (ছবির নিচের বর্ডারের ৫০% ভেতরে)">
        <select className="input max-w-xs" value={value.logoPosition || 'left'} onChange={(e) => set('logoPosition', e.target.value)}>
          <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
        </select>
      </Field>
      <Field label="ফটোকার্ড লোগো (ঐচ্ছিক)">
        <div className="flex items-center gap-3 flex-wrap">
          {value.logoUrl && <img src={asset(value.logoUrl)} className="w-16 h-16 object-contain bg-slate-100 rounded-full p-2" alt="Logo preview" />}
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => upload('logoUrl', e.target.files[0])} className="text-sm" />
          {value.logoUrl && <button className="text-sm text-red-600" onClick={() => set('logoUrl', '')}>ডিফল্ট লোগো</button>}
        </div>
        <p className="meta mt-1">নিজস্ব লোগো না দিলে সাইটের /logo.png ব্যবহার হবে।</p>
      </Field>
      <button className="btn-primary" disabled={busy} onClick={save}><i className="fa-regular fa-floppy-disk" /> {busy ? 'অপেক্ষা করুন…' : 'সেটিংস সংরক্ষণ'}</button>
    </div>
  </>;
}
