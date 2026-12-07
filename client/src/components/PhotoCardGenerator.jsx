import { useEffect, useRef, useState } from 'react';
import api, { asset, errMsg } from '../services/api.js';
import { useToast } from './Toast.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

async function imageData(src) {
  if (!src) return '';
  const response = await fetch(src, { mode: 'cors', credentials: 'same-origin' });
  if (!response.ok) throw new Error('ছবি লোড করা যায়নি');
  const blob = await response.blob();
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function renderPng(node, width, height, fontUrl) {
  const clone = node.cloneNode(true);
  clone.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
  const bgMatch = getComputedStyle(node).backgroundImage.match(/url\(["']?(.*?)["']?\)/);
  if (bgMatch?.[1]) clone.style.backgroundImage = `url("${await imageData(bgMatch[1])}")`;
  if (fontUrl) { const fontData = await imageData(fontUrl); const fontStyle = document.createElement('style'); fontStyle.textContent = `@font-face{font-family:KhelaCardCustom;src:url('${fontData}') format('truetype')}`; clone.insertBefore(fontStyle, clone.firstChild); }
  const imgs = [...clone.querySelectorAll('img')], originals = [...node.querySelectorAll('img')];
  for (let i = 0; i < imgs.length; i += 1) if (originals[i]?.src) imgs[i].setAttribute('src', await imageData(originals[i].src));
  const previewWidth = 360, previewHeight = Number(node.dataset.previewHeight || 360);
  const markup = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${previewWidth} ${previewHeight}"><foreignObject width="${previewWidth}" height="${previewHeight}"><div xmlns="http://www.w3.org/1999/xhtml">${markup}</div></foreignObject></svg>`;
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), objectUrl = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.src = objectUrl;
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('ফটোকার্ড তৈরি করা যায়নি')); });
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0, width, height);
    return await new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error('PNG তৈরি করা যায়নি')), 'image/png'));
  } finally { URL.revokeObjectURL(objectUrl); }
}

export default function PhotoCardGenerator({ article, onClose }) {
  const toast = useToast();
  const { isSuper } = useAuth();
  const cardRef = useRef(null), headlineRef = useRef(null), selectionRef = useRef(null);
  const [config, setConfig] = useState(null);
  const [fontSize, setFontSize] = useState(58);
  const [bold, setBold] = useState(true);
  const [headlineColor, setHeadlineColor] = useState('#ffffff');
  const [busy, setBusy] = useState(false);
  const [headlineHtml, setHeadlineHtml] = useState('');
  const image = article.media?.type === 'image' ? asset(article.media.url) : '';
  const date = article.publishedAt ? new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(article.publishedAt)) : today();

  useEffect(() => { api.get('/settings').then(({ data }) => { const c = data.photoCard || {}; setConfig(c); setFontSize(Number(c.headlineFontSize) || 58); setBold(c.headlineBold !== false); setHeadlineColor(c.headlineColor || '#ffffff'); }).catch((e) => toast.error(errMsg(e))); }, []);
  useEffect(() => {
    if (headlineRef.current && !headlineRef.current.innerHTML) { headlineRef.current.innerHTML = esc(article.title); setHeadlineHtml(headlineRef.current.innerHTML); }
  }, [article.title, config]);
  useEffect(() => {
    if (config?.fontUrl) { const style = document.createElement('style'); style.dataset.photocardFont = 'true'; style.textContent = `@font-face{font-family:KhelaCardCustom;src:url("${asset(config.fontUrl)}") format("truetype");font-display:swap}`; document.head.appendChild(style); document.fonts?.load('16px KhelaCardCustom'); return () => style.remove(); }
  }, [config?.fontUrl]);

  const saveSelection = () => { const s = window.getSelection(); if (s?.rangeCount && headlineRef.current?.contains(s.anchorNode)) selectionRef.current = s.getRangeAt(0).cloneRange(); };
  const format = (command, value) => {
    if (!isSuper) return;
    headlineRef.current?.focus();
    if (selectionRef.current) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(selectionRef.current); }
    document.execCommand(command, false, value); saveSelection(); setHeadlineHtml(headlineRef.current?.innerHTML || '');
  };
  const updateHtml = () => setHeadlineHtml(headlineRef.current?.innerHTML || '');
  const saveStyle = async () => {
    setBusy(true);
    try { const next = { ...config, headlineFontSize: fontSize, headlineBold: bold, headlineColor }; const { data } = await api.put('/admin/settings/photocard', { value: next }); setConfig(data); toast.success('হেডলাইন স্টাইল সংরক্ষণ হয়েছে'); }
    catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };
  const download = async () => {
    if (!cardRef.current) return;
    setBusy(true);
    try {
      if (config.fontUrl) await document.fonts?.load('16px KhelaCardCustom');
      const blob = await renderPng(cardRef.current, Number(config.width) || 1080, Number(config.height) || 1080, config.fontUrl ? asset(config.fontUrl) : '');
      const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `khela-tv-photocard-${article.slug}.png`; link.click();
      const downloadUrl = link.href; setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000); toast.success('ফটোকার্ড ডাউনলোড হয়েছে');
    } catch (e) { toast.error(e.message || 'ডাউনলোড করা যায়নি'); }
    setBusy(false);
  };
  const share = async () => {
    if (!cardRef.current) return;
    setBusy(true);
    try {
      const blob = await renderPng(cardRef.current, Number(config.width) || 1080, Number(config.height) || 1080, config.fontUrl ? asset(config.fontUrl) : '');
      const file = new File([blob], `khela-tv-${article.slug}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] }) && navigator.share) await navigator.share({ files: [file], title: article.title });
      else if (navigator.share) await navigator.share({ title: article.title, text: article.title, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); toast.success('শেয়ার লিংক কপি হয়েছে'); }
    } catch (e) { if (e.name !== 'AbortError') toast.error(e.message || 'শেয়ার করা যায়নি'); }
    setBusy(false);
  };

  if (!config) return <div className="card p-4 mt-5 text-sm text-slate-500">ফটোকার্ড সেটিংস লোড হচ্ছে…</div>;
  if (!image) return <div className="card p-4 mt-5 text-sm text-slate-500">এই নিউজে ছবি নেই, তাই ফটোকার্ড তৈরি করা যাবে না।</div>;
  const width = Number(config.width) || 1080, height = Number(config.height) || 1080;
  const previewHeight = 360 * height / width;
  const bg = config.backgroundUrl ? asset(config.backgroundUrl) : '';
  const logo = config.logoUrl ? asset(config.logoUrl) : '/logo.png';
  const scale = 360 / width;
  const fontFamily = config.fontUrl ? 'KhelaCardCustom, sans-serif' : 'Arial, sans-serif';
  return (
    <section className="card p-4 sm:p-5 mt-5 no-print">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div><h2 className="font-bold text-lg">ফটোকার্ড তৈরি করুন</h2><p className="meta">টেমপ্লেট অনুযায়ী ফটোকার্ড ডাউনলোড বা শেয়ার করুন</p></div>
        <button className="btn-ghost !p-2" onClick={onClose} aria-label="বন্ধ করুন"><i className="fa-solid fa-xmark" /></button>
      </div>
      <div className="grid lg:grid-cols-[minmax(0,360px)_1fr] gap-5 items-start">
        <div className="mx-auto w-full max-w-[360px]">
          <div ref={cardRef} data-preview-height={previewHeight} style={{ width: '360px', height: `${previewHeight}px`, maxWidth: '100%', overflow: 'hidden', position: 'relative', boxSizing: 'border-box', background: bg ? `center / cover no-repeat url("${bg}")` : 'linear-gradient(145deg,#07152b,#172b4d 55%,#7c182a)', color: '#fff', fontFamily }}>
            <div style={{ position: 'absolute', left: `${config.dateX ?? 50}%`, top: `${config.dateY ?? 5}%`, transform: 'translate(-50%,-50%)', fontSize: `${Math.max(8, 18 * scale)}px`, fontWeight: 700, whiteSpace: 'nowrap', textShadow: '0 1px 4px #000' }}>{date}</div>
            <img src={image} crossOrigin="anonymous" alt="" style={{ position: 'absolute', left: '4%', top: '15%', width: '92%', height: '48%', objectFit: 'cover', border: `${Math.max(1, 5 * scale)}px solid #e11d48`, borderRadius: `${12 * scale}px`, boxSizing: 'border-box' }} />
            <div style={{ position: 'absolute', left: `${config.logoX ?? 82}%`, top: `${config.logoY ?? 13}%`, transform: 'translate(-50%,-50%)', width: `${Math.max(36, 100 * scale)}px`, height: `${Math.max(36, 100 * scale)}px`, borderRadius: '50%', background: '#fff', border: `${(Number(config.logoStrokeWidth) || 0) * scale}px solid ${config.logoStrokeColor || '#fff'}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: '0 2px 10px #0006' }}>
              <img src={logo} crossOrigin="anonymous" alt="Khela TV" style={{ width: '88%', height: '88%', objectFit: 'contain' }} />
            </div>
            <div style={{ position: 'absolute', left: '5%', right: '5%', top: '68%', bottom: '13%', overflow: 'hidden', padding: '0 3px', textAlign: 'left', fontSize: `${fontSize * scale}px`, fontWeight: bold ? 800 : 500, lineHeight: 1.3, color: headlineColor, textShadow: '0 1px 3px #000' }}>
              <div ref={headlineRef} contentEditable={isSuper} suppressContentEditableWarning onInput={updateHtml} onMouseUp={saveSelection} onKeyUp={saveSelection} style={{ outline: 'none', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }} />
            </div>
            <div style={{ position: 'absolute', bottom: '2%', left: '4%', right: '4%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: `${Math.max(7, 13 * scale)}px`, fontWeight: 700, textShadow: '0 1px 3px #000' }}><span>KHELA.TV</span><span>www.khela.tv</span></div>
          </div>
          <p className="meta text-center mt-2">প্রিভিউ · {width} × {height} px</p>
        </div>
        <div className="space-y-4">
          {isSuper ? <div className="space-y-2">
            <label className="label">হেডলাইন কাস্টমাইজেশন (শুধু সুপারঅ্যাডমিন)</label>
            <div className="flex flex-wrap gap-2 items-center">
              <button type="button" className="btn-ghost !p-2" onClick={() => setFontSize((v) => Math.max(16, v - 2))} title="ফন্ট ছোট"><i className="fa-solid fa-minus" /></button>
              <span className="text-sm tabular-nums">{fontSize}px</span>
              <button type="button" className="btn-ghost !p-2" onClick={() => setFontSize((v) => Math.min(180, v + 2))} title="ফন্ট বড়"><i className="fa-solid fa-plus" /></button>
              <button type="button" className={bold ? 'btn-primary !p-2' : 'btn-ghost !p-2'} onClick={() => setBold((v) => !v)} title="Bold"><i className="fa-solid fa-bold" /></button>
              <label className="btn-ghost !p-2 cursor-pointer" title="নির্বাচিত অংশের রং"><i className="fa-solid fa-palette" /><input className="w-5 h-5 ml-1 align-middle" type="color" value={headlineColor} onChange={(e) => { setHeadlineColor(e.target.value); format('foreColor', e.target.value); }} /></label>
              <button className="btn-primary" disabled={busy} onClick={saveStyle}>স্টাইল সেভ করুন</button>
            </div>
            <p className="meta">হেডলাইনের লেখা সম্পাদনা করুন, অংশ নির্বাচন করে রং দিন এবং Enter দিয়ে নতুন লাইন তৈরি করুন। স্টাইল সেভ করলে পরের সব ফটোকার্ডে এই ডিফল্ট সেটিং থাকবে।</p>
          </div> : <p className="meta">ফটোকার্ডের ডিজাইন ও হেডলাইন স্টাইল সুপারঅ্যাডমিন নির্ধারণ করেন।</p>}
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" disabled={busy} onClick={download}><i className="fa-solid fa-download" /> {busy ? 'তৈরি হচ্ছে…' : 'ডাউনলোড'}</button>
            <button className="btn bg-[#1877F2] text-white" disabled={busy} onClick={share}><i className="fa-solid fa-share-nodes" /> শেয়ার</button>
          </div>
        </div>
      </div>
    </section>
  );
}
