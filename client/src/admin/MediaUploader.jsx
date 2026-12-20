import { useEffect, useRef, useState } from 'react';
import { uploadFile } from './uploadFile.js';
import { asset, errMsg, videoThumbnail } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';

export default function MediaUploader({ value, onChange }) {
  const toast = useToast();
  const input = useRef();
  const [drag, setDrag] = useState(false);
  const [pct, setPct] = useState(null);

  const handle = async (file) => {
    if (!file) return;
    if (!/^(image|video)\//.test(file.type)) return toast.error('শুধু ছবি বা ভিডিও দিন');
    setPct(0);
    try {
      const r = await uploadFile(file, setPct);
      let thumbUrl = r.thumbUrl || '';
      if (file.type.startsWith('video/')) {
        // Capture a frame from the uploaded video locally and store it as a normal image.
        const objectUrl = URL.createObjectURL(file);
        try {
          const frame = await new Promise((resolve, reject) => {
            const video = document.createElement('video');
            video.preload = 'metadata'; video.muted = true; video.playsInline = true;
            video.onloadedmetadata = () => { video.currentTime = Math.min(1, Math.max(0, (video.duration || 1) / 2)); };
            video.onseeked = () => {
              try {
                const canvas = document.createElement('canvas');
                canvas.width = video.videoWidth || 640; canvas.height = video.videoHeight || 360;
                canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
                canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('থাম্বনেইল তৈরি করা যায়নি')), 'image/jpeg', 0.82);
              } catch (error) { reject(error); }
            };
            video.onerror = () => reject(new Error('ভিডিও থেকে থাম্বনেইল তৈরি করা যায়নি'));
            video.src = objectUrl;
          });
          const poster = new File([frame], 'video-thumbnail.jpg', { type: 'image/jpeg' });
          const uploadedPoster = await uploadFile(poster);
          thumbUrl = uploadedPoster.url;
        } catch (error) {
          console.warn('Video thumbnail generation failed:', error);
        } finally { URL.revokeObjectURL(objectUrl); }
      }
      onChange({ ...r, thumbUrl, caption: value?.caption || '' });
      toast.success('আপলোড সম্পন্ন');
    } catch (e) { toast.error(errMsg(e)); }
    setPct(null);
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

  return (
    <div>
      {value?.url ? (
        <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-night-line">
          {value.type === 'video' ? <video src={asset(value.url)} poster={value.thumbUrl ? asset(value.thumbUrl) : videoThumbnail(value.url)} controls className="w-full max-h-64 bg-black" /> : <img src={asset(value.url)} alt="" className="w-full max-h-64 object-cover" />}
          <div className="absolute top-2 right-2 flex gap-1">
            <button type="button" onClick={() => input.current.click()} className="btn bg-white/90 text-ink !p-2" title="বদলান"><i className="fa-solid fa-rotate" /></button>
            <button type="button" onClick={() => onChange(null)} className="btn bg-red-600 text-white !p-2" title="সরান"><i className="fa-solid fa-trash" /></button>
          </div>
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
