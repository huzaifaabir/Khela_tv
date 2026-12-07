import { useEffect, useRef, useState } from 'react';
import api, { asset, errMsg } from '../services/api.js';
import { useToast } from './Toast.jsx';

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

async function renderPng(node) {
  const clone = node.cloneNode(true);
  clone.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
  const bgMatch = getComputedStyle(node).backgroundImage.match(/url\(["']?(.*?)["']?\)/);
  if (bgMatch?.[1]) clone.style.backgroundImage = `url("${await imageData(bgMatch[1])}")`;
  const imgs = [...clone.querySelectorAll('img')];
  const originals = [...node.querySelectorAll('img')];
  for (let i = 0; i < imgs.length; i += 1) {
    if (originals[i]?.src) imgs[i].setAttribute('src', await imageData(originals[i].src));
  }
  const width = 1080;
  const height = 1350;
  const markup = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 360 450"><foreignObject width="360" height="450"><div xmlns="http://www.w3.org/1999/xhtml">${markup}</div></foreignObject></svg>`;
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = objectUrl;
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('ফটোকার্ড তৈরি করা যায়নি')); });
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.scale(3, 3);
    ctx.drawImage(img, 0, 0, 360, 450);
    return await new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error('PNG তৈরি করা যায়নি')), 'image/png'));
  } finally { URL.revokeObjectURL(objectUrl); }
}

export default function PhotoCardGenerator({ article, onClose }) {
  const toast = useToast();
  const cardRef = useRef(null);
  const headlineRef = useRef(null);
  const selectionRef = useRef(null);
  const [config, setConfig] = useState(null);
  const [fontSize, setFontSize] = useState(22);
  const [busy, setBusy] = useState(false);
  const [headlineHtml, setHeadlineHtml] = useState('');
  const image = article.media?.type === 'image' ? asset(article.media.url) : '';
  const date = article.publishedAt ? new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(article.publishedAt)) : today();

  useEffect(() => {
    api.get('/settings').then(({ data }) => setConfig(data.photoCard || {})).catch((e) => toast.error(errMsg(e)));
  }, []);

  useEffect(() => {
    if (headlineRef.current && !headlineRef.current.innerHTML) {
      headlineRef.current.innerHTML = esc(article.title);
      setHeadlineHtml(headlineRef.current.innerHTML);
    }
  }, [article.title, config]);

  const saveSelection = () => {
    const selection = window.getSelection();
    if (selection?.rangeCount && headlineRef.current?.contains(selection.anchorNode)) selectionRef.current = selection.getRangeAt(0).cloneRange();
  };
  const format = (command, value) => {
    headlineRef.current?.focus();
    if (selectionRef.current) {
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(selectionRef.current);
    }
    document.execCommand(command, false, value);
    saveSelection();
    setHeadlineHtml(headlineRef.current?.innerHTML || '');
  };
  const updateHtml = () => setHeadlineHtml(headlineRef.current?.innerHTML || '');
  const download = async () => {
    if (!cardRef.current) return;
    setBusy(true);
    try {
      const blob = await renderPng(cardRef.current);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `khela-tv-photocard-${article.slug}.png`;
      link.click();
      const downloadUrl = link.href;
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      toast.success('ফটোকার্ড ডাউনলোড হয়েছে');
    } catch (e) { toast.error(e.message || 'ডাউনলোড করা যায়নি'); }
    setBusy(false);
  };
  const share = async () => {
    if (!cardRef.current) return;
    setBusy(true);
    try {
      const blob = await renderPng(cardRef.current);
      const file = new File([blob], `khela-tv-${article.slug}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] }) && navigator.share) await navigator.share({ files: [file], title: article.title });
      else if (navigator.share) await navigator.share({ title: article.title, text: article.title, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); toast.success('শেয়ার লিংক কপি হয়েছে'); }
    } catch (e) { if (e.name !== 'AbortError') toast.error(e.message || 'শেয়ার করা যায়নি'); }
    setBusy(false);
  };

  if (!config) return <div className="card p-4 mt-5 text-sm text-slate-500">ফটোকার্ড সেটিংস লোড হচ্ছে…</div>;
  if (!image) return <div className="card p-4 mt-5 text-sm text-slate-500">এই নিউজে ছবি নেই, তাই ফটোকার্ড তৈরি করা যাবে না।</div>;

  const bg = config.backgroundUrl ? asset(config.backgroundUrl) : '';
  const logo = config.logoUrl ? asset(config.logoUrl) : '/logo.png';
  const dateAlign = config.datePosition || 'center';
  const logoAlign = config.logoPosition || 'left';

  return (
    <section className="card p-4 sm:p-5 mt-5 no-print">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div><h2 className="font-bold text-lg">ফটোকার্ড তৈরি করুন</h2><p className="meta">হেডলাইন নিজের মতো সাজিয়ে ডাউনলোড বা শেয়ার করুন</p></div>
        <button className="btn-ghost !p-2" onClick={onClose} aria-label="বন্ধ করুন"><i className="fa-solid fa-xmark" /></button>
      </div>
      <div className="grid lg:grid-cols-[minmax(0,360px)_1fr] gap-5 items-start">
        <div className="mx-auto w-full max-w-[360px]">
          <div ref={cardRef} style={{ width: '360px', height: '450px', maxWidth: '100%', overflow: 'hidden', position: 'relative', boxSizing: 'border-box', padding: '15px', background: bg ? `center / cover no-repeat url("${bg}")` : 'linear-gradient(145deg,#07152b,#172b4d 55%,#7c182a)', color: '#fff', fontFamily: 'Arial, sans-serif' }}>
            <div style={{ height: '25px', display: 'flex', justifyContent: dateAlign === 'left' ? 'flex-start' : dateAlign === 'right' ? 'flex-end' : 'center', alignItems: 'center', fontSize: '12px', fontWeight: 700, letterSpacing: '.2px', textShadow: '0 1px 4px #000' }}>{date}</div>
            <div style={{ position: 'relative', marginTop: '10px' }}>
              <img src={image} crossOrigin="anonymous" alt="" style={{ display: 'block', width: '100%', height: '235px', objectFit: 'cover', border: '4px solid #e11d48', borderRadius: '10px', boxSizing: 'border-box' }} />
              <div style={{ position: 'absolute', bottom: '-37px', left: logoAlign === 'left' ? '12px' : logoAlign === 'right' ? 'auto' : '50%', right: logoAlign === 'right' ? '12px' : 'auto', transform: logoAlign === 'center' ? 'translateX(-50%)' : 'none', width: '74px', height: '74px', borderRadius: '50%', background: '#fff', border: '3px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: '0 2px 10px #0006' }}>
                <img src={logo} crossOrigin="anonymous" alt="Khela TV" style={{ width: '88%', height: '88%', objectFit: 'contain' }} />
              </div>
            </div>
            <div style={{ marginTop: '54px', height: '115px', overflow: 'hidden', padding: '0 3px', textAlign: 'left', fontSize: `${fontSize}px`, fontWeight: 800, lineHeight: 1.35, color: '#fff', textShadow: '0 1px 3px #000' }}>
              <div ref={headlineRef} contentEditable suppressContentEditableWarning onInput={updateHtml} onMouseUp={saveSelection} onKeyUp={saveSelection} style={{ outline: 'none', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }} />
            </div>
            <div style={{ position: 'absolute', bottom: '10px', left: '15px', right: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10px', fontWeight: 700, textShadow: '0 1px 3px #000' }}>
              <span>KHELA.TV</span><span>www.khela.tv</span>
            </div>
          </div>
          <p className="meta text-center mt-2">প্রিভিউ · 1080 × 1350 px</p>
        </div>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="label">হেডলাইন ফরম্যাট</label>
            <div className="flex flex-wrap gap-2 items-center">
              <button type="button" className="btn-ghost !p-2" onClick={() => setFontSize((v) => Math.max(12, v - 2))} title="ফন্ট ছোট"><i className="fa-solid fa-minus" /></button>
              <span className="text-sm tabular-nums">{fontSize}px</span>
              <button type="button" className="btn-ghost !p-2" onClick={() => setFontSize((v) => Math.min(34, v + 2))} title="ফন্ট বড়"><i className="fa-solid fa-plus" /></button>
              <button type="button" className="btn-ghost !p-2" onClick={() => format('bold')} title="Bold"><i className="fa-solid fa-bold" /></button>
              <label className="btn-ghost !p-2 cursor-pointer" title="নির্বাচিত অংশের রং"><i className="fa-solid fa-palette" /><input className="w-5 h-5 ml-1 align-middle" type="color" defaultValue="#ffe066" onChange={(e) => format('foreColor', e.target.value)} /></label>
            </div>
            <p className="meta">হেডলাইনের অংশ নির্বাচন করে Bold বা রং দিন। নতুন লাইনের জন্য Enter চাপুন।</p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-night p-3 text-sm">
            <b>টিপস:</b> ফটোকার্ডের তারিখ ও লোগোর অবস্থান সুপার অ্যাডমিন নির্ধারণ করেন। এখানে শুধু হেডলাইন সাজানো যাবে।
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" disabled={busy} onClick={download}><i className="fa-solid fa-download" /> {busy ? 'তৈরি হচ্ছে…' : 'ডাউনলোড'}</button>
            <button className="btn bg-[#1877F2] text-white" disabled={busy} onClick={share}><i className="fa-solid fa-share-nodes" /> শেয়ার</button>
          </div>
        </div>
      </div>
    </section>
  );
}
