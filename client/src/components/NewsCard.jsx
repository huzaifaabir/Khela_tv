import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { asset } from '../services/api.js';
import { fmtDate, newsPath, catPath, bn } from '../utils/format.js';

export function Thumb({ media, className = '', alt = '', priority = false }) {
  const src = media?.type === 'image' ? asset(media.thumbUrl || media.url) : media?.thumbUrl ? asset(media.thumbUrl) : '';
  if (src) return <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" className={`object-cover w-full h-full ${className}`} />;
  return (
    <div className={`w-full h-full bg-gradient-to-br from-brand to-slate-900 flex items-center justify-center text-white/80 ${className}`}>
      <i className={`fa-solid ${media?.type === 'video' ? 'fa-circle-play' : 'fa-futbol'} text-3xl`} />
    </div>
  );
}
const Tag = ({ c }) => c && (
  <Link to={catPath(c.slug)} className="inline-block bg-brand text-white text-[11px] font-bold px-2 py-0.5 rounded">{c.name}</Link>
);

export default function NewsCard({ n, variant = 'card', index = 0 }) {
  const to = newsPath(n.slug);
  const hover = { whileHover: { y: -3 }, transition: { duration: 0.2 } };
  if (variant === 'large')
    return (
      <motion.div {...hover} initial={{opacity:0,y:18}} whileInView={{opacity:1,y:0}} viewport={{once:false,amount:.12}} transition={{duration:.42,delay:Math.min(index*.045,.22)}} className="relative rounded-xl overflow-hidden group h-full min-h-[340px] sm:min-h-[380px] lg:min-h-[420px] shadow-card">
        <Link to={to} className="block h-full">
          <div className="absolute inset-0"><Thumb media={n.media} alt={n.title} priority className="group-hover:scale-105 transition duration-500" /></div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
          <div className="absolute bottom-0 p-4 sm:p-6 text-white">
            <Tag c={n.category} />
            <h2 className="mt-2 text-xl sm:text-3xl font-bold leading-snug line-clamp-3">{n.title}</h2>
            <p className="text-xs mt-2 opacity-80">{fmtDate(n.publishedAt)}</p>
          </div>
        </Link>
      </motion.div>
    );
  if (variant === 'row')
    return (
      <motion.div initial={{opacity:0,x:12}} whileInView={{opacity:1,x:0}} viewport={{once:false,amount:.15}} transition={{duration:.32}}><Link to={to} className="flex gap-3 group">
        <div className="w-24 h-20 sm:w-28 shrink-0 rounded-lg overflow-hidden"><Thumb media={n.media} alt={n.title} className="group-hover:scale-105 transition" /></div>
        <div className="min-w-0">
          <h3 className="font-semibold leading-snug line-clamp-2 group-hover:text-brand transition">{n.title}</h3>
          <p className="meta mt-1">{fmtDate(n.publishedAt)}</p>
        </div>
      </Link></motion.div>
    );
  if (variant === 'text')
    return (
      <Link to={to} className="flex gap-3 items-start group">
        <span className="text-2xl font-extrabold text-brand/30 leading-none w-7">{bn(index + 1)}</span>
        <span className="font-semibold leading-snug group-hover:text-brand transition line-clamp-2">{n.title}</span>
      </Link>
    );
  return (
    <motion.article {...hover} initial={{opacity:0,y:18}} whileInView={{opacity:1,y:0}} viewport={{once:false,amount:.12}} transition={{duration:.42,delay:Math.min(index*.045,.22)}} className="card overflow-hidden group h-full flex flex-col">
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
    </motion.article>
  );
}
export const CardSkeleton = () => (
  <div className="card overflow-hidden"><div className="skeleton aspect-video rounded-none" /><div className="p-4 space-y-2"><div className="skeleton h-4 w-16" /><div className="skeleton h-5" /><div className="skeleton h-5 w-2/3" /></div></div>
);
