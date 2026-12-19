import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import api, { asset, errMsg } from '../services/api.js';
import { useToast } from './Toast.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

const today = () => new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

const imageCache = new Map();
function loadImage(src) {
  if (imageCache.has(src)) return imageCache.get(src);
  const pending = new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src) && !src.startsWith(window.location.origin)) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(src);
      reject(new Error('ছবি লোড করা যায়নি। ছবির URL বা CORS সেটিংস পরীক্ষা করুন।'));
    };
    img.src = src;
  });
  imageCache.set(src, pending);
  // Keep the cache bounded so browsing many articles cannot retain unlimited images.
  if (imageCache.size > 8) imageCache.delete(imageCache.keys().next().value);
  return pending;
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
  const imageStrokeSize = Math.max(0, Number(config.imageStrokeSize ?? 5));
  if (imageStrokeSize > 0) {
    ctx.strokeStyle = config.imageStrokeColor || '#e11d48';
    ctx.lineWidth = imageStrokeSize * scale;
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 12 * scale); ctx.stroke();
  }
  ctx.fillStyle = config.dateColor || '#ffffff';
  ctx.font = '700 ' + (Math.max(10, Number(config.dateFontSize) || 18)) + 'px ' + (config.fontUrl ? 'KhelaCardCustom, ' : '') + '"Noto Serif Bengali", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(date, width * (Number(config.dateX ?? 50) / 100), height * (Number(config.dateY ?? 5) / 100));
  const logoImg = await loadImage(logo || '/logo.png');
  const logoSize = Math.max(16, Number(config.logoSize) || 100);
  const lx = width * (Number(config.logoX ?? 82) / 100), ly = height * (Number(config.logoY ?? 13) / 100);
  ctx.drawImage(logoImg, lx - logoSize / 2, ly - logoSize / 2, logoSize, logoSize);
  const text = String(headline || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').trim();
  const size = Math.max(16, Number(fontSize) || Number(config.headlineFontSize) || 58);
  ctx.fillStyle = color || config.headlineColor || '#ffffff';
  ctx.font = (bold ? '800 ' : '500 ') + size + 'px ' + (config.fontUrl ? 'KhelaCardCustom, ' : '') + '"Noto Serif Bengali", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lines = wrapText(ctx, text, width * .88);
  const lineHeight = size * 1.3, maxLines = Math.max(1, Math.floor((height * .28) / lineHeight));
  const visible = lines.slice(0, maxLines), startY = height * .745 - ((visible.length - 1) * lineHeight) / 2;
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
  const canEditHeadline = ['admin', 'superadmin'].includes(profile?.role);
  const [headline, setHeadline] = useState(article.photoCard?.headline || article.title);
  const [config, setConfig] = useState(null);
  const [fontSize, setFontSize] = useState(Number(article.photoCard?.fontSize) || 58), [bold, setBold] = useState(article.photoCard?.bold !== false);
  const [savedPhotoCard, setSavedPhotoCard] = useState(article.photoCard || null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewBlob, setPreviewBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const image = article.media?.type === 'image' ? asset(article.media.url) : '';
  const date = article.publishedAt ? new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(article.publishedAt)) : today();
  const logo = '/logo.png';

  useEffect(() => {
    const handleEscape = (event) => { if (event.key === 'Escape') onClose?.(); };
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleEscape);
    return () => { document.body.style.overflow = oldOverflow; window.removeEventListener('keydown', handleEscape); };
  }, [onClose]);
  useEffect(() => {
    api.get('/settings', { params: { _photocardRefresh: Date.now() }, headers: { 'Cache-Control': 'no-cache' } }).then(({ data }) => {
      const c = data.photoCard || {};
      setConfig(c);
      // The Admin Panel font size is the single source of truth for every photo card,
      // including articles that already have a saved per-article photoCard config.
      setFontSize(Number(c.headlineFontSize) || 58);
      if (!article.photoCard) setBold(c.headlineBold !== false);
    }).catch((e) => toast.error(errMsg(e)));
  }, []);
  useEffect(() => {
    if (!config?.fontUrl) return;
    const style = document.createElement('style');
    style.textContent = '@font-face{font-family:KhelaCardCustom;src:url("' + asset(config.fontUrl) + '") format("truetype");font-display:swap}';
    document.head.appendChild(style); document.fonts?.load('16px KhelaCardCustom');
    return () => style.remove();
  }, [config?.fontUrl]);

  const makeBlob = async () => {
    if (config.fontUrl) {
      await Promise.all([
        document.fonts?.load((bold ? '800 ' : '500 ') + fontSize + 'px KhelaCardCustom'),
        document.fonts?.load('700 ' + (Math.max(10, Number(config.dateFontSize) || 18)) + 'px KhelaCardCustom'),
      ]);
    }
    return renderPng({
      width: Number(config.width) || 1080, height: Number(config.height) || 1080,
      config, image, logo, date, headline,
      fontSize, bold, color: config.headlineColor || '#ffffff',
    });
  };
  // The preview itself is rendered from this PNG. Copy, download and share reuse
  // the exact same Blob so the exported image cannot differ from what is shown.
  useEffect(() => {
    if (!config) return;
    let active = true;
    let objectUrl = '';
    setPreviewLoading(true);
    setPreviewBlob(null);
    setPreviewUrl('');
    makeBlob().then((blob) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setPreviewBlob(blob);
      setPreviewUrl(objectUrl);
    }).catch((e) => {
      if (active) toast.error(e.message || 'ফটোকার্ড প্রিভিউ তৈরি করা যায়নি');
    }).finally(() => {
      if (active) setPreviewLoading(false);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [config, image, logo, date, headline, fontSize, bold]);
  const savePhotoCard = async () => {
    if (!canEditHeadline) return;
    setSaving(true);
    try {
      const { data } = await api.put('/admin/news/' + article._id + '/photocard', {
        headline,
        fontSize,
        bold,
      });
      setSavedPhotoCard(data.photoCard);
      toast.success('ফটোকার্ড সংরক্ষণ হয়েছে। এখন এটিই চূড়ান্ত ফটোকার্ড।');
    } catch (e) {
      toast.error(errMsg(e) || 'ফটোকার্ড সংরক্ষণ করা যায়নি');
    } finally {
      setSaving(false);
    }
  };
  const copyImage = async () => {
    setBusy(true);
    try {
      const blob = previewBlob;
      if (!blob) throw new Error('ফটোকার্ড প্রস্তুত হচ্ছে, একটু অপেক্ষা করুন।');
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('এই ব্রাউজারে ছবি কপি সমর্থিত নয়। Chrome/Edge-এ HTTPS ব্যবহার করুন।');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast.success('ফটোকার্ডের ছবি কপি হয়েছে');
    } catch (e) { toast.error(e.message || 'ছবি কপি করা যায়নি'); }
    finally { setBusy(false); }
  };
  const download = async () => {
    setBusy(true);
    try { if (!previewBlob) throw new Error('ফটোকার্ড প্রস্তুত হচ্ছে, একটু অপেক্ষা করুন।'); saveBlob(previewBlob, 'khela-tv-photocard-' + article.slug + '.png'); toast.success('ফটোকার্ড ডাউনলোড শুরু হয়েছে'); }
    catch (e) { toast.error(e.message || 'ডাউনলোড করা যায়নি'); }
    finally { setBusy(false); }
  };
  const share = async () => {
    setBusy(true);
    try {
      const blob = previewBlob;
      if (!blob) throw new Error('ফটোকার্ড প্রস্তুত হচ্ছে, একটু অপেক্ষা করুন।');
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

  if (!config) return createPortal(<div className="fixed inset-0 z-[10000] bg-black/70 flex items-center justify-center p-4" onClick={onClose}><div className="card p-6"><img src="/logo.png" className="w-14 h-14 mx-auto animate-pulse" alt="Khela TV" /><div className="w-14 h-14 -mt-14 mx-auto rounded-full border-2 border-brand border-t-transparent animate-spin" /></div></div>, document.body);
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
            <div style={{ width: '360px', maxWidth: '100%', height: previewHeight + 'px', overflow: 'hidden', background: '#0b1728', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {previewUrl
                ? <img src={previewUrl} alt="ফটোকার্ড প্রিভিউ" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'fill' }} />
                : <div className="flex flex-col items-center gap-3 text-white"><img src="/logo.png" className="w-14 h-14 animate-pulse" alt="Khela TV" /><div className="w-14 h-14 -mt-[68px] rounded-full border-2 border-brand border-t-transparent animate-spin" /><span className="text-xs mt-4">ফটোকার্ড তৈরি হচ্ছে…</span></div>}
            </div>
            <p className="meta text-center mt-2">প্রিভিউ · {width} × {height} px</p>
          </div>
          <div className="space-y-4 min-w-0">
            <div className="space-y-3">
              {canEditHeadline ? (
                <>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="text-sm font-semibold">হেডলাইন ফন্ট সাইজ (px)
                      <input className="input mt-1" type="number" min="16" max="180" value={fontSize} onChange={(e) => setFontSize(Math.max(16, Math.min(180, Number(e.target.value) || 58)))} />
                    </label>
                  </div>
                  <button type="button" className={bold ? 'btn-primary !p-2' : 'btn-ghost !p-2'} onClick={() => setBold((v) => !v)} aria-pressed={bold}>
                    <i className="fa-solid fa-bold" /> {bold ? 'Bold চালু' : 'Bold বন্ধ'}
                  </button>
                </>
              ) : (
                <p className="meta rounded-lg border border-slate-200 dark:border-night-line p-3">
                  {savedPhotoCard ? 'Admin/Super Admin কর্তৃক সংরক্ষিত চূড়ান্ত ফটোকার্ড দেখছেন।' : 'ফন্ট সাইজ ও Bold পরিবর্তনের সুবিধা শুধু Admin ও Super Admin-এর জন্য।'}
                </p>
              )}
              <label className="block text-sm font-semibold">হেডলাইন {canEditHeadline ? 'সম্পাদনা করুন (Enter দিয়ে নতুন লাইন)' : '(শুধু দেখার জন্য)'}
                <textarea className="input mt-1" rows={4} value={headline} readOnly={!canEditHeadline} onChange={(e) => setHeadline(e.target.value)} placeholder="এখানে ফটোকার্ডের হেডলাইন লিখুন…" />
              </label>
              {canEditHeadline && (
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" className="btn-primary" disabled={saving || previewLoading || !previewBlob} onClick={savePhotoCard}>
                    <i className="fa-regular fa-floppy-disk" /> {saving ? 'সংরক্ষণ হচ্ছে…' : 'ফটোকার্ড Save করুন'}
                  </button>
                  {savedPhotoCard && <span className="meta">সর্বশেষ সংরক্ষিত: {new Date(savedPhotoCard.updatedAt || Date.now()).toLocaleString('bn-BD')}</span>}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-200 dark:border-night-line">
              <button className="btn-primary" disabled={busy || previewLoading || !previewBlob} onClick={download}><i className="fa-solid fa-download" /> {busy ? 'তৈরি হচ্ছে…' : 'ডাউনলোড'}</button>
              <button className="btn bg-[#1877F2] text-white" disabled={busy || previewLoading || !previewBlob} onClick={share}><i className="fa-solid fa-share-nodes" /> শেয়ার</button>
              <button className="btn-ghost" disabled={busy || previewLoading || !previewBlob} onClick={copyImage}><i className="fa-regular fa-copy" /> ছবি কপি</button>
            </div>
          </div>
        </div>
      </section>
    </div>,
    document.body
  );
}
