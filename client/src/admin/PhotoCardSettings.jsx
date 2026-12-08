import { useEffect, useRef, useState } from 'react';
import api, { asset, errMsg } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';
import { Field, PageHead, Spinner } from './ui.jsx';
import { uploadFile } from './uploadFile.js';

const defaults = { backgroundUrl: '', logoUrl: '', fontUrl: '', width: 1080, height: 1080, dateX: 50, dateY: 5, logoX: 82, logoY: 13, headlineFontSize: 58, headlineBold: true, headlineColor: '#ffffff', headlineShadowEnabled: true, headlineShadowColor: '#000000', headlineShadowBlur: 5, dateColor: '#ffffff', dateShadowEnabled: true, dateShadowColor: '#000000', dateShadowBlur: 4, logoSize: 100, dateFontSize: 18 };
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
    try {
      const payload = { ...value };
      const { data } = await api.put('/admin/settings/photocard', { value: payload });
      setValue({ ...defaults, ...payload, ...(data || {}) });
      toast.success('ফটোকার্ড টেমপ্লেট সংরক্ষণ হয়েছে');
    } catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(false); }
  };
  const move = (e) => {
    if (!drag || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    set(drag + 'X', Number(x.toFixed(1)));
    set(drag + 'Y', Number(y.toFixed(1)));
  };
  const startDrag = (e, key) => {
    if (!customize) return;
    e.preventDefault(); e.stopPropagation();
    setDrag(key);
    if (canvasRef.current?.setPointerCapture) canvasRef.current.setPointerCapture(e.pointerId);
  };
  if (!value) return <Spinner />;
  const bg = value.backgroundUrl ? asset(value.backgroundUrl) : '';
  const logo = value.logoUrl ? asset(value.logoUrl) : '/logo.png';
  const cardWidth = Number(value.width) || 1080;
  const cardHeight = Number(value.height) || 1080;
  const previewHeight = 360 * cardHeight / cardWidth;
  const previewScale = 360 / cardWidth;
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
      <Field label="নিজস্ব বাংলা/ইংরেজি ফন্ট (.TTF)">
        <div className="flex items-center gap-3 flex-wrap">
          <input type="file" accept=".ttf,font/ttf,application/x-font-ttf" disabled={busy} onChange={(e) => upload('fontUrl', e.target.files[0])} className="text-sm" />
          {value.fontUrl && <button className="text-sm text-red-600" onClick={() => set('fontUrl', '')}>ফন্ট সরান</button>}
        </div>
        <p className="meta mt-1">{value.fontUrl ? 'কাস্টম ফন্ট সেট করা আছে।' : 'ফন্ট না দিলে ডিফল্ট ফন্ট ব্যবহার হবে।'}</p>
      </Field>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="হেডলাইন ফন্ট সাইজ (px)"><input className="input" type="number" min="16" max="180" value={value.headlineFontSize} onChange={(e) => set('headlineFontSize', Number(e.target.value))} /></Field>
        <Field label="লোগোর সাইজ (px)"><input className="input" type="number" min="40" max="400" value={value.logoSize} onChange={(e) => set('logoSize', Number(e.target.value))} /></Field>
        <Field label="তারিখের ফন্ট সাইজ (px)"><input className="input" type="number" min="10" max="100" value={value.dateFontSize} onChange={(e) => set('dateFontSize', Number(e.target.value))} /></Field>
        <Field label="হেডলাইন রং"><input type="color" value={value.headlineColor} onChange={(e) => set('headlineColor', e.target.value)} className="h-10 w-20" /></Field>
        <Field label="তারিখের রং"><input type="color" value={value.dateColor || "#ffffff"} onChange={(e) => set('dateColor', e.target.value)} className="h-10 w-20" /></Field>
        <Field label="Headline Drop Shadow"><div className="flex items-center gap-2"><input type="checkbox" checked={value.headlineShadowEnabled !== false} onChange={(e) => set('headlineShadowEnabled', e.target.checked)} /> চালু</div><div className="flex items-center gap-2 mt-2"><input type="color" aria-label="Headline shadow color" value={value.headlineShadowColor || "#000000"} onChange={(e) => set('headlineShadowColor', e.target.value)} className="h-9 w-14" /><input className="input w-24" type="number" min="0" max="30" value={value.headlineShadowBlur ?? 5} onChange={(e) => set('headlineShadowBlur', Number(e.target.value))} aria-label="Headline shadow blur" /></div></Field>
        <Field label="Date Drop Shadow"><div className="flex items-center gap-2"><input type="checkbox" checked={value.dateShadowEnabled !== false} onChange={(e) => set('dateShadowEnabled', e.target.checked)} /> চালু</div><div className="flex items-center gap-2 mt-2"><input type="color" aria-label="Date shadow color" value={value.dateShadowColor || "#000000"} onChange={(e) => set('dateShadowColor', e.target.value)} className="h-9 w-14" /><input className="input w-24" type="number" min="0" max="30" value={value.dateShadowBlur ?? 4} onChange={(e) => set('dateShadowBlur', Number(e.target.value))} aria-label="Date shadow blur" /></div></Field>
        <Field label="হেডলাইন Bold"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!value.headlineBold} onChange={(e) => set('headlineBold', e.target.checked)} /> Bold চালু</label></Field>
      </div>
      <div className="border-t pt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h3 className="font-bold">লোগো ও তারিখের অবস্থান</h3><p className="meta">ডেমো স্পোর্টস ছবির ওপর লোগো/তারিখ টেনে পছন্দমতো বসান।</p></div>
          <button type="button" className={customize ? 'btn-primary' : 'btn-ghost'} onClick={() => { setCustomize((v) => !v); setDrag(''); }}>{customize ? 'Customize বন্ধ করুন' : 'Customize'}</button>
        </div>
        <div ref={canvasRef} onPointerMove={move} onPointerUp={() => setDrag('')} onPointerCancel={() => setDrag('')}
          className="relative w-full max-w-[360px] overflow-hidden rounded-xl border-2 border-slate-300 select-none"
          style={{ height: `${previewHeight}px`, background: bg ? `center / cover no-repeat url("${bg}")` : 'linear-gradient(145deg,#07152b,#172b4d 55%,#7c182a)' }}>
          <div className="absolute left-[4%] top-[12%] w-[92%] h-[48%] overflow-hidden flex items-center justify-center" style={{ border: `${Math.max(1, 5 * previewScale)}px solid #e11d48`, borderRadius: `${12 * previewScale}px`, boxSizing: 'border-box', background: 'linear-gradient(135deg,#1e293b,#075985 55%,#065f46)' }}>
            <div className="absolute inset-0 opacity-25 bg-[radial-gradient(circle_at_25%_35%,white,transparent_28%),linear-gradient(135deg,transparent_40%,#000_100%)]" />
            <div className="relative text-center text-white drop-shadow-lg"><i className="fa-solid fa-futbol text-5xl mb-2" /><div className="font-black tracking-[0.2em] text-sm">SPORTS PHOTO</div><div className="text-[10px] opacity-80">DEMO IMAGE PREVIEW</div></div>
          </div>
          <div onPointerDown={(e) => startDrag(e, 'date')} className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded px-2 py-1 text-white font-bold text-xs ${customize ? 'ring-2 ring-dashed ring-yellow-300 cursor-move' : ''}`}
            style={{ left: value.dateX + '%', top: value.dateY + '%', color: value.dateColor || "#ffffff", fontSize: `${Math.max(8, (Number(value.dateFontSize) || 18) * previewScale)}px`, textShadow: value.dateShadowEnabled === false ? "none" : `0 1px ${Math.max(0, Number(value.dateShadowBlur ?? 4) * previewScale)}px ${value.dateShadowColor || "#000000"}` }}>৭ ডিসেম্বর ২০২৬</div>
          <div className="absolute left-1/2 bottom-[8%] -translate-x-1/2 w-[88%] text-center font-black leading-tight" style={{ color: value.headlineColor || "#ffffff", fontSize: `${Math.max(12, (Number(value.headlineFontSize) || 58) * previewScale)}px`, fontWeight: value.headlineBold === false ? 500 : 900, textShadow: value.headlineShadowEnabled === false ? "none" : `0 2px ${Math.max(0, Number(value.headlineShadowBlur ?? 5) * previewScale)}px ${value.headlineShadowColor || "#000000"}` }}>ফটোকার্ডের নমুনা শিরোনাম</div>
          <div onPointerDown={(e) => startDrag(e, 'logo')} className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center overflow-visible ${customize ? 'ring-2 ring-dashed ring-yellow-300 cursor-move' : ''}`} style={{ left: value.logoX + '%', top: value.logoY + '%', width: `${Math.max(16, (Number(value.logoSize) || 100) * previewScale)}px`, height: `${Math.max(16, (Number(value.logoSize) || 100) * previewScale)}px` }}
             >
            <img src={logo} alt="Logo" className="w-full h-full object-contain pointer-events-none drop-shadow-md" />
          </div>
        </div>
        <p className="meta">তারিখ: X {value.dateX}% / Y {value.dateY}% · লোগো: X {value.logoX}% / Y {value.logoY}%</p>
      </div>
      <button className="btn-primary" disabled={busy} onClick={save}><i className="fa-regular fa-floppy-disk" /> {busy ? 'অপেক্ষা করুন…' : 'সেটিংস সংরক্ষণ'}</button>
    </div>
  </>;
}
