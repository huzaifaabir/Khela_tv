import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api, { asset, errMsg } from '../services/api.js';
import { useToast } from './Toast.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { uploadFile } from '../admin/uploadFile.js';

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src) && !src.startsWith(window.location.origin)) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ছবি লোড করা যায়নি। ছবির URL বা CORS সেটিংস পরীক্ষা করুন।'));
    img.src = src;
  });
}
function drawCover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale, sh = h / scale;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}
function wrapText(ctx, text, maxWidth) {
  const lines = [];
  String(text || '').split(/\n/).forEach((paragraph) => {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) { lines.push(''); return; }
    let line = '';
    for (const word of words) {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; }
      else line = next;
    }
    if (line) lines.push(line);
  });
  return lines;
}
async function renderPng({ width, height, config, image, logo, date, headline, fontSize, bold, color }) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('ছবি তৈরি করার Canvas পাওয়া যায়নি।');
  const bgUrl = config.backgroundUrl ? asset(config.backgroundUrl) : '';
  if (bgUrl) drawCover(ctx, await loadImage(bgUrl), 0, 0, width, height);
  else {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#07152b'); gradient.addColorStop(.55, '#172b4d'); gradient.addColorStop(1, '#7c182a');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
  }
  const scale = width / 360;
  const photo = await loadImage(image);
  const px = width * .04, py = height * .12, pw = width * .92, ph = height * .48;
  ctx.save(); ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 12 * scale); ctx.clip();
  drawCover(ctx, photo, px, py, pw, ph); ctx.restore();
  ctx.strokeStyle = '#e11d48'; ctx.lineWidth = Math.max(1, 5 * scale);
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 12 * scale); ctx.stroke();
  ctx.fillStyle = config.dateColor || '#ffffff';
  ctx.font = '700 ' + (Math.max(10, (Number(config.dateFontSize) || 18) * scale)) + 'px "Noto Serif Bengali", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(date, width * (Number(config.dateX ?? 50) / 100), height * (Number(config.dateY ?? 5) / 100));
  const logoImg = await loadImage(logo || '/logo.png');
  const logoSize = Math.max(16, (Number(config.logoSize) || 100) * scale);
  const lx = width * (Number(config.logoX ?? 82) / 100), ly = height * (Number(config.logoY ?? 13) / 100);
  ctx.drawImage(logoImg, lx - logoSize / 2, ly - logoSize / 2, logoSize, logoSize);
  const text = String(headline || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').trim();
  const size = Math.max(16, Number(fontSize) || Number(config.headlineFontSize) || 58) * scale;
  ctx.fillStyle = color || config.headlineColor || '#ffffff';
  ctx.font = (bold ? '800 ' : '500 ') + size + 'px ' + (config.fontUrl ? 'KhelaCardCustom, ' : '') + '"Noto Serif Bengali", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lines = wrapText(ctx, text, width * .88);
  const lineHeight = size * 1.3, maxLines = Math.max(1, Math.floor((height * .19) / lineHeight));
  const visible = lines.slice(0, maxLines), startY = height * .775 - ((visible.length - 1) * lineHeight) / 2;
  visible.forEach((line, i) => ctx.fillText(line, width / 2, startY + i * lineHeight, width * .9));
  return await new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG তৈরি করা যায়নি।')), 'image/png'));
}
function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = filename; link.style.display = 'none';
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const field = document.createElement('textarea');
  field.value = text; field.style.position = 'fixed'; field.style.opacity = '0';
  document.body.appendChild(field); field.select();
  const ok = document.execCommand('copy'); field.remove();
  if (!ok) throw new Error('লিংক কপি করা যায়নি।');
}

export default function PhotoCardGenerator({ article, onClose }) {
  const toast = useToast();
  const { profile } = useAuth();
  const canCustomize = ['admin', 'superadmin'].includes(profile?.role);
  const cardRef = useRef(null), headlineRef = useRef(null), selectionRef = useRef(null);
  const [config, setConfig] = useState(null);
  const [fontSize, setFontSize] = useState(58), [bold, setBold] = useState(true);
  const [headlineColor, setHeadlineColor] = useState('#ffffff');
  const [busy, setBusy] = useState(false), [drag, setDrag] = useState('');
  const image = article.media?.type === 'image' ? asset(article.media.url) : '';
  const date = article.publishedAt ? new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(article.publishedAt)) : today();
  const logo = config?.logoUrl ? asset(config.logoUrl) : '/logo.png';

  useEffect(() => {
    const handleEscape = (event) => { if (event.key === 'Escape') onClose?.(); };
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleEscape);
    return () => { document.body.style.overflow = oldOverflow; window.removeEventListener('keydown', handleEscape); };
  }, [onClose]);
  useEffect(() => {
    api.get('/settings').then(({ data }) => {
      const c = data.photoCard || {};
      setConfig(c); setFontSize(Number(c.headlineFontSize) || 58);
      setBold(c.headlineBold !== false); setHeadlineColor(c.headlineColor || '#ffffff');
    }).catch((e) => toast.error(errMsg(e)));
  }, []);
  useEffect(() => {
    if (headlineRef.current && !headlineRef.current.innerHTML) headlineRef.current.innerHTML = esc(article.title);
  }, [article.title, config]);
  useEffect(() => {
    if (!config?.fontUrl) return;
    const style = document.createElement('style');
    style.textContent = '@font-face{font-family:KhelaCardCustom;src:url("' + asset(config.fontUrl) + '") format("truetype");font-display:swap}';
    document.head.appendChild(style); document.fonts?.load('16px KhelaCardCustom');
    return () => style.remove();
  }, [config?.fontUrl]);

  const saveSelection = () => {
    const s = window.getSelection();
    if (s?.rangeCount && headlineRef.current?.contains(s.anchorNode)) selectionRef.current = s.getRangeAt(0).cloneRange();
  };
  const format = (command, value) => {
    if (!canCustomize) return;
    headlineRef.current?.focus();
    if (selectionRef.current) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(selectionRef.current); }
    document.execCommand(command, false, value);
  };
  const saveStyle = async () => {
    setBusy(true);
    try {
      const next = { ...config, headlineFontSize: fontSize, headlineBold: bold, headlineColor };
      const { data } = await api.put('/admin/settings/photocard', { value: next });
      setConfig(data); toast.success('ফটোকার্ডের ডিজাইন সংরক্ষণ হয়েছে');
    } catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(false); }
  };
  const upload = async (key, file) => {
    if (!file) return;
    setBusy(true);
    try { const result = await uploadFile(file); setConfig((v) => ({ ...v, [key]: result.url })); toast.success('আপলোড সম্পন্ন'); }
    catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(false); }
  };
  const moveElement = (event) => {
    if (!drag || !cardRef.current || !canCustomize) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    setConfig((v) => ({ ...v, [drag + 'X']: Number(x.toFixed(1)), [drag + 'Y']: Number(y.toFixed(1)) }));
  };
  const makeBlob = async () => {
    if (config.fontUrl) await document.fonts?.load((bold ? '800 ' : '500 ') + fontSize + 'px KhelaCardCustom');
    return renderPng({
      width: Number(config.width) || 1080, height: Number(config.height) || 1080,
      config, image, logo, date, headline: headlineRef.current?.innerText || article.title,
      fontSize, bold, color: headlineColor,
    });
  };
  const download = async () => {
    setBusy(true);
    try { saveBlob(await makeBlob(), 'khela-tv-photocard-' + article.slug + '.png'); toast.success('ফটোকার্ড ডাউনলোড শুরু হয়েছে'); }
    catch (e) { toast.error(e.message || 'ডাউনলোড করা যায়নি'); }
    finally { setBusy(false); }
  };
  const share = async () => {
    setBusy(true);
    try {
      const blob = await makeBlob();
      const file = new File([blob], 'khela-tv-' + article.slug + '.png', { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: article.title, text: article.title });
        toast.success('ফটোকার্ড শেয়ার সম্পন্ন');
      } else {
        saveBlob(blob, 'khela-tv-photocard-' + article.slug + '.png');
        try { await copyText(window.location.href); toast.success('ফটোকার্ড ডাউনলোড হয়েছে এবং নিউজের লিংক কপি হয়েছে'); }
        catch { toast.success('ফটোকার্ড ডাউনলোড হয়েছে। এখন ডাউনলোড করা ছবিটি শেয়ার করুন।'); }
      }
    } catch (e) { if (e.name !== 'AbortError') toast.error(e.message || 'শেয়ার করা যায়নি'); }
    finally { setBusy(false); }
  };

  if (!config) return createPortal(<div className="fixed inset-0 z-[10000] bg-black/70 flex items-center justify-center p-4" onClick={onClose}><div className="card p-6">ফটোকার্ড লোড হচ্ছে…</div></div>, document.body);
  if (!image) return createPortal(<div className="fixed inset-0 z-[10000] bg-black/70 flex items-center justify-center p-4" onClick={onClose}><div className="card p-6">এই নিউজে ছবি নেই, তাই ফটোকার্ড তৈরি করা যাবে না। <button className="btn-ghost ml-2" onClick={onClose}>বন্ধ</button></div></div>, document.body);
  const width = Number(config.width) || 1080, height = Number(config.height) || 1080;
  const previewHeight = 360 * height / width, scale = 360 / width;
  const bg = config.backgroundUrl ? asset(config.backgroundUrl) : '';
  const fontFamily = config.fontUrl ? 'KhelaCardCustom, sans-serif' : '"Noto Serif Bengali", sans-serif';
  return createPortal(
    <div className="fixed inset-0 z-[10000] bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 no-print" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="photocard-modal-title" className="card w-full max-w-5xl max-h-[94vh] overflow-y-auto p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3 mb-5 sticky top-0 z-10 bg-white dark:bg-night-card pb-3 border-b border-slate-200 dark:border-night-line">
          <div><h2 id="photocard-modal-title" className="font-bold text-lg sm:text-xl">ফটোকার্ড তৈরি করুন</h2><p className="meta">প্রিভিউ দেখুন, ডাউনলোড বা শেয়ার করুন</p></div>
          <button className="btn-ghost !p-2" onClick={onClose} aria-label="বন্ধ করুন"><i className="fa-solid fa-xmark" /></button>
        </div>
        <div className="grid lg:grid-cols-[minmax(0,360px)_1fr] gap-5 items-start">
          <div className="mx-auto w-full max-w-[360px]">
            <div ref={cardRef} onPointerMove={moveElement} onPointerUp={() => setDrag('')} onPointerCancel={() => setDrag('')}
              style={{ width: '360px', height: previewHeight + 'px', maxWidth: '100%', overflow: 'hidden', position: 'relative', boxSizing: 'border-box', background: bg ? 'center / cover no-repeat url("' + bg + '")' : 'linear-gradient(145deg,#07152b,#172b4d 55%,#7c182a)', color: '#fff', fontFamily }}>
              <div onPointerDown={(e) => { if (canCustomize) { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); setDrag('date'); } }} style={{ position: 'absolute', left: (config.dateX ?? 50) + '%', top: (config.dateY ?? 5) + '%', transform: 'translate(-50%,-50%)', fontSize: (Math.max(8, (Number(config.dateFontSize) || 18) * scale)) + 'px', fontWeight: 700, whiteSpace: 'nowrap', color: config.dateColor || '#ffffff', cursor: canCustomize ? 'move' : 'default' }}>{date}</div>
              <img src={image} crossOrigin="anonymous" alt="" style={{ position: 'absolute', left: '4%', top: '12%', width: '92%', height: '48%', objectFit: 'cover', border: (Math.max(1, 5 * scale)) + 'px solid #e11d48', borderRadius: (12 * scale) + 'px', boxSizing: 'border-box' }} />
              <div onPointerDown={(e) => { if (canCustomize) { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); setDrag('logo'); } }} style={{ position: 'absolute', left: (config.logoX ?? 82) + '%', top: (config.logoY ?? 13) + '%', transform: 'translate(-50%,-50%)', width: (Math.max(16, (Number(config.logoSize) || 100) * scale)) + 'px', height: (Math.max(16, (Number(config.logoSize) || 100) * scale)) + 'px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'visible', cursor: canCustomize ? 'move' : 'default' }}>
                <img src={logo} crossOrigin="anonymous" alt="Khela TV" style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} />
              </div>
              <div style={{ position: 'absolute', left: '5%', right: '5%', top: '68%', bottom: '13%', overflow: 'hidden', padding: '0 3px', textAlign: 'center', fontSize: (fontSize * scale) + 'px', fontWeight: bold ? 800 : 500, lineHeight: 1.3, color: headlineColor }}>
                <div ref={headlineRef} contentEditable={canCustomize} suppressContentEditableWarning onMouseUp={saveSelection} onKeyUp={saveSelection} style={{ outline: 'none', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{article.title}</div>
              </div>
            </div>
            <p className="meta text-center mt-2">প্রিভিউ · {width} × {height} px</p>
          </div>
          <div className="space-y-4 min-w-0">
            {canCustomize ? <div className="space-y-3">
              <div><label className="label">ডিজাইন কাস্টমাইজেশন</label><p className="meta">তারিখ ও লোগো প্রিভিউয়ের ওপর টেনে সরাতে পারবেন। Save করলে সবার জন্য একই টেমপ্লেট হবে।</p></div>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="text-sm font-semibold">ব্যাকগ্রাউন্ড ছবি<input className="block mt-1 w-full text-xs" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => upload('backgroundUrl', e.target.files?.[0])} /></label>
                <label className="text-sm font-semibold">লোগো<input className="block mt-1 w-full text-xs" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => upload('logoUrl', e.target.files?.[0])} /></label>
                <label className="text-sm font-semibold">কাস্টম ফন্ট (.TTF)<input className="block mt-1 w-full text-xs" type="file" accept=".ttf,font/ttf" disabled={busy} onChange={(e) => upload('fontUrl', e.target.files?.[0])} /></label>
                <label className="text-sm font-semibold">হেডলাইন ফন্ট সাইজ<input className="input mt-1" type="number" min="16" max="180" value={fontSize} onChange={(e) => setFontSize(Math.max(16, Math.min(180, Number(e.target.value) || 58)))} /></label>
                <label className="text-sm font-semibold">লোগোর সাইজ<input className="input mt-1" type="number" min="40" max="400" value={config.logoSize || 100} onChange={(e) => setConfig((v) => ({ ...v, logoSize: Number(e.target.value) }))} /></label>
                <label className="text-sm font-semibold">তারিখের ফন্ট সাইজ<input className="input mt-1" type="number" min="10" max="100" value={config.dateFontSize || 18} onChange={(e) => setConfig((v) => ({ ...v, dateFontSize: Number(e.target.value) }))} /></label>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <button type="button" className={bold ? 'btn-primary !p-2' : 'btn-ghost !p-2'} onClick={() => setBold((v) => !v)} title="Bold"><i className="fa-solid fa-bold" /></button>
                <label className="btn-ghost !p-2 cursor-pointer">হেডলাইন রং <input className="w-6 h-6 ml-1 align-middle" type="color" value={headlineColor} onChange={(e) => { setHeadlineColor(e.target.value); format('foreColor', e.target.value); }} /></label>
                <label className="btn-ghost !p-2 cursor-pointer">তারিখের রং <input className="w-6 h-6 ml-1 align-middle" type="color" value={config.dateColor || '#ffffff'} onChange={(e) => setConfig((v) => ({ ...v, dateColor: e.target.value }))} /></label>
              </div>
              <button className="btn-primary" disabled={busy} onClick={saveStyle}><i className="fa-regular fa-floppy-disk" /> {busy ? 'অপেক্ষা করুন…' : 'ডিজাইন সেভ করুন'}</button>
            </div> : <p className="meta">এটি Khela TV-এর নির্ধারিত ফটোকার্ড টেমপ্লেট। শুধু অ্যাডমিন ও সুপার অ্যাডমিন ডিজাইন পরিবর্তন করতে পারবেন।</p>}
            <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-200 dark:border-night-line">
              <button className="btn-primary" disabled={busy} onClick={download}><i className="fa-solid fa-download" /> {busy ? 'তৈরি হচ্ছে…' : 'ডাউনলোড'}</button>
              <button className="btn bg-[#1877F2] text-white" disabled={busy} onClick={share}><i className="fa-solid fa-share-nodes" /> শেয়ার</button>
            </div>
          </div>
        </div>
      </section>
    </div>,
    document.body
  );
}
