import { useEffect, useRef, useState } from 'react';
import { uploadFile } from './uploadFile.js';
import { asset, errMsg } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';

export default function MediaUploader({ value, onChange }) {
  const toast = useToast();
  const input = useRef();
  const thumbnailInput = useRef();
  const objectUrlRef = useRef('');
  const [drag, setDrag] = useState(false);
  const [pct, setPct] = useState(null);
  const [previewSrc, setPreviewSrc] = useState('');
  const [capturing, setCapturing] = useState(false);

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  const handle = async (file) => {
    if (!file) return;
    if (!/^(image|video)\//.test(file.type)) return toast.error('শুধু ছবি বা ভিডিও দিন');
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    setPreviewSrc('');
    setPct(0);
    try {
      // Retain a local video URL so a frame can be captured without remote CORS issues.
      const localUrl = file.type.startsWith('video/') ? URL.createObjectURL(file) : '';
      if (localUrl) {
        objectUrlRef.current = localUrl;
        setPreviewSrc(localUrl);
      }
      const r = await uploadFile(file, setPct);
      onChange({ ...r, thumbUrl: r.thumbUrl || '', caption: value?.caption || '' });
      toast.success('আপলোড সম্পন্ন');
    } catch (e) {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
      setPreviewSrc('');
      toast.error(errMsg(e));
    }
    setPct(null);
  };

  const uploadThumbnail = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('শুধু ছবি আপলোড করুন');
    if (file.size > 10 * 1024 * 1024) return toast.error('থাম্বনেইল ছবির সাইজ ১০MB-এর মধ্যে হতে হবে');
    setCapturing(true);
    try {
      const uploaded = await uploadFile(file);
      onChange({ ...value, thumbUrl: uploaded.url, caption: value?.caption || '' });
      toast.success('আপলোড করা ছবিটি থাম্বনেইল হিসেবে সেট হয়েছে');
    } catch (e) { toast.error(errMsg(e)); }
    finally { setCapturing(false); }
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
        <div className="space-y-2">
          <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-night-line">
            {value.type === 'video' ? (
              <>
                <video
                  src={videoSrc}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full max-h-64 bg-black"
                />
                <div className="absolute top-2 left-2 z-10 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => thumbnailInput.current?.click()}
                    disabled={capturing}
                    className="rounded-md bg-white/95 text-slate-900 border border-slate-200 shadow px-3 py-1.5 text-xs font-bold hover:bg-white disabled:opacity-70"
                    title={value.thumbUrl ? "থাম্বনেইল পরিবর্তন করুন" : "থাম্বনেইল ছবি আপলোড করুন"}
                  >
                    <i className={capturing ? 'fa-solid fa-spinner fa-spin mr-1' : 'fa-regular fa-image mr-1'} />
                    {capturing ? 'আপলোড হচ্ছে…' : value.thumbUrl ? 'পরিবর্তন' : 'থাম্বনেইল'}
                  </button>
                  {value.thumbUrl && (
                    <button
                      type="button"
                      onClick={() => { onChange({ ...value, thumbUrl: '', caption: value?.caption || '' }); toast.success('থাম্বনেইল সরানো হয়েছে'); }}
                      className="rounded-md bg-red-600/95 text-white border border-red-700 shadow px-3 py-1.5 text-xs font-bold hover:bg-red-700"
                      title="আপলোড করা থাম্বনেইল সরান"
                    >
                      <i className="fa-solid fa-trash mr-1" /> সরান
                    </button>
                  )}
                </div>
              </>
            ) : <img src={asset(value.url)} alt="" className="w-full max-h-64 object-cover" />}
            <div className="absolute top-2 right-2 flex gap-1">
              <button type="button" onClick={() => input.current.click()} className="btn bg-white/90 text-ink !p-2" title="বদলান"><i className="fa-solid fa-rotate" /></button>
              <button type="button" onClick={() => onChange(null)} className="btn bg-red-600 text-white !p-2" title="সরান"><i className="fa-solid fa-trash" /></button>
            </div>
          </div>
          {value.type === 'video' && (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-night-line p-2">
              {value.thumbUrl ? (
                <>
                  <img src={asset(value.thumbUrl)} alt="আপলোড করা থাম্বনেইল প্রিভিউ" className="w-28 aspect-video rounded object-cover bg-black" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-green-600"><i className="fa-solid fa-check-circle mr-1" /> থাম্বনেইল আপলোড হয়েছে</p>
                    <p className="text-xs text-slate-500">এই ছবিটিই ওয়েবসাইটে ভিডিওর থাম্বনেইল হিসেবে দেখাবে।</p>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500">থাম্বনেইল ছবি আপলোড করা হয়নি। ওয়েবসাইটে ভিডিও থেকে স্বয়ংক্রিয় ছবি দেখানোর চেষ্টা করা হবে।</p>
              )}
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
      <input ref={thumbnailInput} type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => { uploadThumbnail(e.target.files[0]); e.target.value = ''; }} />
      <input ref={input} type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={(e) => { handle(e.target.files[0]); e.target.value = ''; }} />
      {value?.url && <input className="input mt-2" placeholder="ক্যাপশন (ঐচ্ছিক)" value={value.caption || ''} onChange={(e) => onChange({ ...value, caption: e.target.value })} />}
    </div>
  );
}
