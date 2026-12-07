import { Link } from 'react-router-dom';
import { newsPath } from '../utils/format.js';
export default function Ticker({ items = [] }) {
  if (!items.length) return null;
  const row = [...items, ...items];
  return (
    <div className="bg-ink text-white no-print">
      <div className="max-w-7xl mx-auto flex items-center">
        <span className="bg-brand px-3 py-2 text-sm font-bold shrink-0 z-10"><i className="fa-solid fa-bolt" /> ব্রেকিং</span>
        <div className="overflow-hidden flex-1"><div className="ticker-track flex w-max whitespace-nowrap">
          {row.map((n, i) => <Link key={i} to={newsPath(n.slug)} className="px-6 py-2 text-sm hover:text-accent">• {n.title}</Link>)}
        </div></div>
      </div>
    </div>
  );
}
