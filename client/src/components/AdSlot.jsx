import { useSite } from '../contexts/SiteContext.jsx';
import { asset } from '../services/api.js';
export default function AdSlot({ position = 'sidebar', className = '' }) {
  const { ads } = useSite();
  const ad = ads.find((a) => a.position === position);
  if (!ad) return <div className={`border-2 border-dashed border-slate-300 dark:border-night-line rounded-xl flex items-center justify-center text-slate-400 text-sm min-h-[200px] ${className}`}>বিজ্ঞাপন</div>;
  const img = <img src={asset(ad.imageUrl)} alt={ad.title} loading="lazy" className="w-full rounded-xl" />;
  return <div className={className}>{ad.link ? <a href={ad.link} target="_blank" rel="noopener noreferrer sponsored">{img}</a> : img}</div>;
}
