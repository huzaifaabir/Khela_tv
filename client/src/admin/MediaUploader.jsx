import { useEffect, useRef, useState } from 'react';
import { uploadFile } from './uploadFile.js';
import { asset, errMsg } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';

export default function MediaUploader({ value, onChange }) {
  const toast = useToast();
  const input = useRef();
  const videoRef = useRef();
  const objectUrlRef = useRef('');
  const [drag, setDrag] = useState(false);
  const [pct, setPct] = useState(null);
  const [previewSrc, setPreviewSrc] = useState('');
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [capturing, setCapturing] = useState(false);

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  const handle = async (file) => {
    if (!file) return;
    if (!/^(image|video)\//.test(file.type)) return toast.error('শুধু ছবি বা ভিডিও দিন');
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    setPreviewSrc('');
    setDuration(0);
    setCurrentTime(0);
    setPct(0);
    try {
      // Keep a local preview of the uploaded video so the editor can capture
      // an exact frame without depending on remote video CORS settings.
      const localUrl = file.type.startsWith('video/') ? URL.createObjectURL(file) : '';
      if (localUrl) {
        objectUrlRef.current = localUrl;
        setPreviewSrc(localUrl);
      }
      const r = await uploadFile(file, setPct);
      onChange({ ...r, thumbUrl: r.thumbUrl || '', caption: value?.caption || '' });
      toast.success('আপলোড সম্পন্ন। ভিডিও থেকে একটি ফ্রেম বেছে থাম্বনেইল সেট করুন।');
    } catch (e) {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
      setPreviewSrc('');
      toast.error(errMsg(e));
    }
    setPct(null);
  };

  const captureThumbnail = async () => {
    const video = videoRef.current;
    if (!video || value?.type !== 'video') return;
    if (!video.videoWidth || !video.videoHeight) return toast.error('ভিডিওটি লোড হওয়া পর্যন্ত অপেক্ষা করুন');
    setCapturing(true);
    try {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1280 / video.videoWidth);
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('থাম্বনেইল তৈরি করা যায়নি');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error('ছবি তৈরি করা যায়নি')), 'image/jpeg', 0.9));
      const imageFile = new File([blob], 'video-thumbnail.jpg', { type: 'image/jpeg' });
      const uploaded = await uploadFile(imageFile);
      onChange({ ...value, thumbUrl: uploaded.url, caption: value?.caption || '' });
      toast.success('নির্বাচিত ফ্রেম থাম্বনেইল হিসেবে সেট হয়েছে');
    } catch (e) {
      toast.error(e?.name === 'SecurityError' ? 'এই ভিডিও থেকে ফ্রেম নেওয়া যাচ্ছে না। ভিডিওটি আবার আপলোড করে চেষ্টা করুন।' : errMsg(e));
    } finally {
      setCapturing(false);
    }
  };

  // Ctrl+V clipboard image paste (ignored while typing in inputs / the rich-text editor)
  useEffect(() => {
    const onPaste = (e) => {
      if (e.target.closest?.('.ql-editor, input, textarea')) return;
      const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
      if (f) { e.preventDefault(); handle(f); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const videoSrc = previewSrc || (value?.url ? asset(value.url) : '');

  return (
    <div>
      {value?.url ? (
        <div className="space-y-3">
          <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-night-line">
            {value.type === 'video' ? (
              <video
                ref={videoRef}
                src={videoSrc}
                crossOrigin={previewSrc ? undefined : 'anonymous'}
                controls
                playsInline
                preload="metadata"
                onLoadedMetadata={(e) => { setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0); setCurrentTime(0); }}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                className="w-full max-h-64 bg-black"
              />
            ) : <img src={asset(value.url)} alt="" className="w-full max-h-64 object-cover" />}
            <div className="absolute top-2 right-2 flex gap-1">
              <button type="button" onClick={() => input.current.click()} className="btn bg-white/90 text-ink !p-2" title="বদলান"><i className="fa-solid fa-rotate" /></button>
              <button type="button" onClick={() => onChange(null)} className="btn bg-red-600 text-white !p-2" title="সরান"><i className="fa-solid fa-trash" /></button>
            </div>
          </div>
          {value.type === 'video' && (
            <div className="rounded-lg border border-slate-200 dark:border-night-line p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">ভিডিও থেকে থাম্বনেইল নির্বাচন</p>
                <span className="text-xs text-slate-500 tabular-nums">{currentTime.toFixed(1)}s / {duration ? duration.toFixed(1) : '—'}s</span>
              </div>
              <input
                aria-label="থাম্বনেইলের জন্য ভিডিওর সময় নির্বাচন"
                type="range" min="0" max={duration || 0} step="0.1"
                value={Math.min(currentTime, duration || 0)}
                disabled={!duration}
                onChange={(e) => { const t = Number(e.target.value); setCurrentTime(t); if (videoRef.current) videoRef.current.currentTime = t; }}
                className="w-full accent-brand"
              />
              <button type="button" onClick={captureThumbnail} disabled={capturing || !duration} className="btn-primary w-full">
                <i className={capturing ? 'fa-solid fa-spinner fa-spin' : 'fa-regular fa-image'} />
                {capturing ? 'থাম্বনেইল তৈরি হচ্ছে…' : 'এই ফ্রেমটি থাম্বনেইল হিসেবে সেট করুন'}
              </button>
              {value.thumbUrl && (
                <div className="flex items-center gap-3">
                  <img src={asset(value.thumbUrl)} alt="নির্বাচিত থাম্বনেইল" className="w-24 aspect-video rounded object-cover bg-black" />
                  <span className="text-xs text-green-600 font-medium">থাম্বনেইল সেট করা হয়েছে</span>
                </div>
              )}
              {!previewSrc && <p className="text-xs text-slate-500">পুরোনো ভিডিওতে ফ্রেম ক্যাপচার করতে ভিডিওটি লোড হওয়ার পর পছন্দের জায়গায় নিয়ে গিয়ে সেট করুন।</p>}
            </div>
          )}
        </div>
      ) : (
        <div onClick={() => input.current.click()} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files[0]); }} tabIndex={0}
          className={`cursor-pointer border-2 border-dashed rounded-lg p-6 text-center transition ${drag ? 'border-brand bg-brand-light dark:bg-night-line' : 'border-slate-300 dark:border-night-line hover:border-brand'}`}>
          <i className="fa-solid fa-cloud-arrow-up text-3xl text-brand" />
          <p className="text-sm mt-2 font-semibold">ছবি/ভিডিও ড্র্যাগ করুন, ক্লিক করুন, বা <kbd className="px-1.5 py-0.5 bg-slate-200 dark:bg-night-line rounded">Ctrl+V</kbd> দিয়ে পেস্ট করুন</p>
          <p className="meta mt-1">JPG, PNG, WEBP, GIF (১০MB) • MP4, WEBM (১০০MB)</p>
        </div>
      )}
      {pct !== null && <div className="h-2 bg-slate-200 dark:bg-night-line rounded mt-2"><div className="h-2 bg-brand rounded transition-all" style={{ width: pct + '%' }} /></div>}
      <input ref={input} type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={(e) => { handle(e.target.files[0]); e.target.value = ''; }} />
      {value?.url && <input className="input mt-2" placeholder="ক্যাপশন (ঐচ্ছিক)" value={value.caption || ''} onChange={(e) => onChange({ ...value, caption: e.target.value })} />}
    </div>
  );
}
