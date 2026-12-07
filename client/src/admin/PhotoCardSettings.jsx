import { useEffect, useRef, useState } from 'react';
import api, { asset, errMsg } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';
import { Field, PageHead, Spinner } from './ui.jsx';
import { uploadFile } from './uploadFile.js';

const defaults = { backgroundUrl: '', logoUrl: '', fontUrl: '', width: 1080, height: 1080, dateX: 50, dateY: 5, logoX: 82, logoY: 13, logoStrokeColor: '#ffffff', logoStrokeWidth: 3, headlineFontSize: 58, headlineBold: true, headlineColor: '#ffffff' };
export default function PhotoCardSettings() {
  const toast = useToast();
  const canvasRef = useRef(null);
  const [value, setValue] = useState(null);
  const [busy, setBusy] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [drag, setDrag] = useState('');
  useEffect(() => { api.get('/admin/settings').then(({ data }) => setValue({ ...defaults, ...(data.photoCard || {}) })).catch((e) => toast.error(errMsg(e))); }, []);
  const set = (key, val) => setValue((v) => ({ ...v, [key]: val }));
  const upload = async (key, file) => {
    if (!file) return;
    setBusy(true);
    try { const result = await uploadFile(file); set(key, result.url); toast.success(key === 'fontUrl' ? 'ফন্ট আপলোড হয়েছে' : 'আপলোড সম্পন্ন'); }
    catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };
  const save = async () => {
    setBusy(true);
    try { const { data } = await api.put('/admin/settings/photocard', { value }); setValue({ ...defaults, ...data }); toast.success('ফটোকার্ড টেমপ্লেট সংরক্ষিত হয়েছে'); }
    catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };
  const move = (e) => {
    if (!drag || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    set(drag + 'X', Number(x.toFixed(1)));
    set(drag + 'Y', Number(y.toFixed(1)));
  };
  const startDrag = (e, key) => { if (!customize) return; e.preventDefault(); e.stopPropagation(); setDrag(key); e.currentTarget.setPointerCapture?.(e.pointerId); };
  if (!value) return <Spinner />;
  const bg = value.backgroundUrl ? asset(value.backgroundUrl) : '';
  const logo = value.logoUrl ? asset(value.logoUrl) : '/logo.png';
  return <>
    <PageHead title="ফটোকার্ড ডিজাইন সেটিংস" />
    <div className="card p-4 space-y-5 max-w-4xl">
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="ফটোকার্ডের প্রস্থ (px)"><input className="input" type="number" min="300" max="4000" value={value.width} onChange={(e) => set('width', Number(e.target.value))} /></Field>
        <Field label="ফটোকার্ডের উচ্চতা (px)"><input className="input" type="number" min="300" max="4000" value={value.height} onChange={(e) => set('height', Number(e.target.value))} /></Field>
      </div>
      <p className="meta">ডিফল্ট সাইজ ১০৮০ × ১০৮০ px। সর্বোচ্চ ৪০০০ × ৪০০০ px পর্যন্ত সেট করতে পারবেন।</p>
      <Field label="ফটোকার্ড ব্যাকগ্রাউন্ড">
        <div className="flex flex-wrap items-center gap-3">
          {value.backgroundUrl && <img src={asset(value.backgroundUrl)} className="w-36 h-24 object-cover rounded-lg border" alt="Background preview" />}
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => upload('backgroundUrl', e.target.files[0])} className="text-sm" />
          {value.backgroundUrl && <button className="text-sm text-red-600" onClick={() => set('backgroundUrl', '')}>ব্যাকগ্রাউন্ড সরান</button>}
        </div>
      </Field>
      <Field label="লোগো">
        <div className="flex items-center gap-3 flex-wrap">
          {value.logoUrl && <img src={asset(value.logoUrl)} className="w-16 h-16 object-contain bg-slate-100 rounded-full p-2" alt="Logo preview" />}
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => upload('logoUrl', e.target.files[0])} className="text-sm" />
          {value.logoUrl && <button className="text-sm text-red-600" onClick={() => set('logoUrl', '')}>ডিফল্ট লোগো</button>}
        </div>
      </Field>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="লোগোর Stroke রং"><input type="color" value={value.logoStrokeColor} onChange={(e) => set('logoStrokeColor', e.target.value)} className="h-10 w-20" /></Field>
        <Field label="লোগোর Stroke (px)"><input className="input" type="number" min="0" max="30" value={value.logoStrokeWidth} onChange={(e) => set('logoStrokeWidth', Number(e.target.value))} /></Field>
      </div>
      <Field label="নিজস্ব বাংলা/ইংরেজি ফন্ট (.TTF)">
        <div className="flex items-center gap-3 flex-wrap">
          <input type="file" accept=".ttf,font/ttf,application/x-font-ttf" disabled={busy} onChange={(e) => upload('fontUrl', e.target.files[0])} className="text-sm" />
          {value.fontUrl && <button className="text-sm text-red-600" onClick={() => set('fontUrl', '')}>ফন্ট সরান</button>}
        </div>
        <p className="meta mt-1">{value.fontUrl ? 'কাস্টম ফন্ট সেট করা আছে।' : 'ফন্ট না দিলে ডিফল্ট ফন্ট ব্যবহার হবে।'}</p>
      </Field>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="হেডলাইন ফন্ট সাইজ (px)"><input className="input" type="number" min="16" max="180" value={value.headlineFontSize} onChange={(e) => set('headlineFontSize', Number(e.target.value))} /></Field>
        <Field label="হেডলাইন রং"><input type="color" value={value.headlineColor} onChange={(e) => set('headlineColor', e.target.value)} className="h-10 w-20" /></Field>
        <Field label="হেডলাইন Bold"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!value.headlineBold} onChange={(e) => set('headlineBold', e.target.checked)} /> Bold চালু</label></Field>
      </div>
      <div className="border-t pt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h3 className="font-bold">লোগো ও তারিখের অবস্থান</h3><p className="meta">Customize চালু করে প্রিভিউর ভেতরে লোগো/তারিখ টেনে পছন্দমতো বসান।</p></div>
          <button type="button" className={customize ? 'btn-primary' : 'btn-ghost'} onClick={() => { setCustomize((v) => !v); setDrag(''); }}>{customize ? 'Customize বন্ধ করুন' : 'Customize'}</button>
        </div>
        <div ref={canvasRef} onPointerMove={move} onPointerUp={() => setDrag('')} onPointerCancel={() => setDrag('')}
          className="relative w-full max-w-[360px] aspect-square overflow-hidden rounded-xl border-2 border-slate-300 select-none"
          style={{ background: bg ? `center / cover no-repeat url("${bg}")` : 'linear-gradient(145deg,#07152b,#172b4d 55%,#7c182a)' }}>
          <div className="absolute inset-0 flex items-center justify-center text-white/25 font-bold text-2xl">NEWS PHOTO</div>
          <div onPointerDown={(e) => startDrag(e, 'date')} className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded px-2 py-1 text-white font-bold text-xs ${customize ? 'ring-2 ring-dashed ring-yellow-300 cursor-move' : ''}`}
            style={{ left: value.dateX + '%', top: value.dateY + '%', textShadow: '0 1px 4px #000' }}>৭ ডিসেম্বর ২০২৬</div>
          <div onPointerDown={(e) => startDrag(e, 'logo')} className={`absolute -translate-x-1/2 -translate-y-1/2 w-[64px] h-[64px] rounded-full bg-white flex items-center justify-center overflow-hidden ${customize ? 'ring-2 ring-dashed ring-yellow-300 cursor-move' : ''}`}
            style={{ left: value.logoX + '%', top: value.logoY + '%', border: `${value.logoStrokeWidth}px solid ${value.logoStrokeColor}`, boxSizing: 'border-box' }}>
            <img src={logo} alt="Logo" className="w-[88%] h-[88%] object-contain pointer-events-none" />
          </div>
        </div>
        <p className="meta">তারিখ: X {value.dateX}% / Y {value.dateY}% · লোগো: X {value.logoX}% / Y {value.logoY}%</p>
      </div>
      <button className="btn-primary" disabled={busy} onClick={save}><i className="fa-regular fa-floppy-disk" /> {busy ? 'অপেক্ষা করুন…' : 'সেটিংস সংরক্ষণ'}</button>
    </div>
  </>;
}
