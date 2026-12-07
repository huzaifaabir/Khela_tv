import NewsCard from './NewsCard.jsx';
import AdSlot from './AdSlot.jsx';
export default function Sidebar({ popular = [], latest = [] }) {
  return (
    <aside className="space-y-6 no-print lg:sticky lg:top-24 self-start">
      {popular.length > 0 && <div className="card p-4"><h3 className="section-title text-lg"><span><i className="fa-solid fa-fire text-brand" /> ট্রেন্ডিং</span></h3><div className="space-y-4">{popular.slice(0, 6).map((n, i) => <NewsCard key={n._id} n={n} variant="text" index={i} />)}</div></div>}
      <AdSlot position="sidebar" />
      {latest.length > 0 && <div className="card p-4"><h3 className="section-title text-lg"><span>সর্বশেষ</span></h3><div className="space-y-4">{latest.slice(0, 5).map((n) => <NewsCard key={n._id} n={n} variant="row" />)}</div></div>}
    </aside>
  );
}
