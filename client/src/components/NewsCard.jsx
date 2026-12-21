import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { asset, videoThumbnail } from '../services/api.js';
import { fmtDate, newsPath, catPath, bn } from '../utils/format.js';

function VideoPreview({ media, alt, className }) {
  const videoRef = useRef(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    let timer;
    let started = false;
    const playPreview = async () => {
      if (started) return;
      started = true;
      try {
        await video.play();
        timer = window.setTimeout(() => video.pause(), 5000);
      } catch {
        // If autoplay is blocked, the poster remains visible.
      }
    };
    let observer;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          playPreview();
          observer.disconnect();
        }
      }, { threshold: 0.35 });
      observer.observe(video);
    } else {
      playPreview();
    }
    return () => {
      if (observer) observer.disconnect();
      if (timer) window.clearTimeout(timer);
      video.pause();
    };
  }, [media?.url]);
  return <video ref={videoRef} src={asset(media.url)} poster={media.thumbUrl ? asset(media.thumbUrl) : videoThumbnail(media.url)} muted playsInline preload="metadata" aria-label={alt} className={`object-cover w-full h-full ${className}`} />;
}

function VideoThumbnail({ media, className, alt, priority }) {
  const generated = videoThumbnail(media?.url, 3);
  const [src, setSrc] = useState(generated || asset(media?.thumbUrl || ''));
  const fallback = asset(media?.thumbUrl || '');
  useEffect(() => setSrc(generated || fallback), [generated, fallback]);
  return src ? <img src={src} alt={alt} width="640" height="360" loading={priority ? "eager" : "lazy"} fetchpriority={priority ? "high" : "auto"} decoding="async" onError={() => { if (src !== fallback && fallback) setSrc(fallback); }} className={`object-cover w-full h-full ${className}`} /> : <div className={`w-full h-full bg-slate-900 ${className}`} />;
}

export function Thumb({ media, className = '', alt = '', priority = false, previewVideo = false }) {
  if (previewVideo && media?.type === 'video' && media?.url) {
    return <VideoPreview media={media} alt={alt} className={className} />;
  }
  if (media?.type === 'video') return <VideoThumbnail media={media} className={className} alt={alt} priority={priority} />;\n  const src = media?.type === 'image' ? asset(media.thumbUrl || media.url) : media?.thumbUrl ? asset(media.thumbUrl) : '';
  if (src) return <img src={src} alt={alt} width="640" height="360" loading={priority ? "eager" : "lazy"} fetchpriority={priority ? "high" : "auto"} decoding="async" className={`object-cover w-full h-full ${className}`} />;
  return (
    <div className={`w-full h-full bg-gradient-to-br from-brand to-slate-900 flex items-center justify-center text-white/80 ${className}`}>
      <i className={`fa-solid ${media?.type === 'video' ? 'fa-circle-play' : 'fa-futbol'} text-3xl`} />
    </div>
  );
}
const Tag = ({ c }) => c && (
  <Link to={catPath(c.slug)} className="inline-block bg-brand text-white text-[11px] font-bold px-2 py-0.5 rounded">{c.name}</Link>
);

export default function NewsCard({ n, variant = 'card', index = 0, previewVideo = false }) {
  const to = newsPath(n.slug);
  if (variant === 'large')
    return (
      <div className="relative rounded-xl overflow-hidden group h-full min-h-[340px] sm:min-h-[380px] lg:min-h-[420px] shadow-card transition-transform duration-200 hover:-translate-y-1">
        <Link to={to} className="block h-full">
          <div className="absolute inset-0"><Thumb media={n.media} alt={n.title} priority previewVideo={previewVideo} className="group-hover:scale-105 transition duration-500" /></div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
          <div className="absolute bottom-0 p-4 sm:p-6 text-white">
            <span className="inline-block bg-brand text-white text-[11px] font-bold px-2 py-0.5 rounded">{n.category?.name}</span>
            <h2 className="mt-2 text-xl sm:text-3xl font-bold leading-snug line-clamp-3">{n.title}</h2>
            <p className="text-xs mt-2 opacity-80">{fmtDate(n.publishedAt)}</p>
          </div>
        </Link>
      </div>
    );
  if (variant === 'row')
    return (
      <div><Link to={to} className="flex gap-3 group">
        <div className="w-24 h-20 sm:w-28 shrink-0 rounded-lg overflow-hidden"><Thumb media={n.media} alt={n.title} previewVideo={previewVideo} className="group-hover:scale-105 transition" /></div>
        <div className="min-w-0">
          <h3 className="font-semibold leading-snug line-clamp-2 group-hover:text-brand transition">{n.title}</h3>
          <p className="meta mt-1">{fmtDate(n.publishedAt)}</p>
        </div>
      </Link></div>
    );
  if (variant === 'text')
    return (
      <Link to={to} className="flex gap-3 items-start group">
        <span className="text-2xl font-extrabold text-brand/30 leading-none w-7">{bn(index + 1)}</span>
        <span className="font-semibold leading-snug group-hover:text-brand transition line-clamp-2">{n.title}</span>
      </Link>
    );
  return (
    <article className="card overflow-hidden group h-full flex flex-col">
      <Link to={to} className="block aspect-video overflow-hidden relative">
        <Thumb media={n.media} alt={n.title} className="group-hover:scale-105 transition duration-500" />
        {n.media?.type === 'video' && <span className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded"><i className="fa-solid fa-play" /> ভিডিও</span>}
      </Link>
      <div className="p-4 flex flex-col flex-1">
        <div><Tag c={n.category} /></div>
        <Link to={to}><h3 className="mt-2 font-bold text-lg leading-snug line-clamp-3 group-hover:text-brand transition">{n.title}</h3></Link>
        {n.excerpt && <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 line-clamp-2">{n.excerpt}</p>}
        <p className="meta mt-auto pt-3"><i className="fa-regular fa-clock" /> {fmtDate(n.publishedAt)}</p>
      </div>
    </article>
  );
}
export const CardSkeleton = () => (
  <div className="card overflow-hidden"><div className="skeleton aspect-video rounded-none" /><div className="p-4 space-y-2"><div className="skeleton h-4 w-16" /><div className="skeleton h-5" /><div className="skeleton h-5 w-2/3" /></div></div>
);
