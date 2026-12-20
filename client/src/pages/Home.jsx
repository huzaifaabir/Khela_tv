import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api.js';
import SEO from '../components/SEO.jsx';
import Ticker from '../components/Ticker.jsx';
import NewsCard, { CardSkeleton } from '../components/NewsCard.jsx';
import Sidebar from '../components/Sidebar.jsx';
import AdSlot from '../components/AdSlot.jsx';
import { useSite } from '../contexts/SiteContext.jsx';
import { catPath } from '../utils/format.js';

export default function Home() {
  const { settings } = useSite();
  const [d, setD] = useState(null);
  const [latest, setLatest] = useState([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(true);
  const [err, setErr] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api.get('/news/home', { signal: controller.signal }).then((r) => {
      setD(r.data);
      setLatest(r.data.latest || []);
      setMore((r.data.latest || []).length === 12);
    }).catch((e) => {
      if (e.code !== 'ERR_CANCELED') setErr(true);
    });
    return () => controller.abort();
  }, []);
  const loadMore = async () => {
    if (loadingMore || !more) return;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const { data } = await api.get('/news', { params: { page: page + 1, limit: 12 } });
      setLatest((current) => {
        const seen = new Set(current.map((n) => n._id));
        return [...current, ...data.items.filter((n) => !seen.has(n._id))];
      });
      setPage(data.page);
      setMore(data.page < data.pages);
    } catch {
      setMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  };
  if (err) return <p className="text-center py-20">খবর লোড করা যায়নি। সার্ভার চালু আছে কি না দেখুন।</p>;
  if (!d) return <div className="max-w-7xl mx-auto px-4 py-6 grid gap-4 md:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}</div>;
  const [hero, ...side] = d.featured || [];
  return (
    <>
      <SEO />
      {settings?.site.showTicker !== false && <Ticker items={d.breaking || []} />}
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-10">
        {hero && (
          <section className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2"><NewsCard n={hero} variant="large" previewVideo /></div>
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1 content-start">{side.slice(0, 3).map((n) => <div key={n._id} className="card p-3"><NewsCard n={n} variant="row" previewVideo /></div>)}</div>
          </section>
        )}
        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="space-y-12 min-w-0">
            <section>
              <h2 className="section-title"><span>সর্বশেষ খবর</span></h2>
              {latest.length === 0 ? <p className="text-slate-500">এখনও কোনো খবর প্রকাশিত হয়নি।</p> :
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{latest.map((n) => <NewsCard key={n._id} n={n} previewVideo />)}</div>}
              {more && <div className="text-center mt-6">
                {moreError && <p className="text-sm text-red-600 mb-2">আরও খবর লোড করা যায়নি। আবার চেষ্টা করুন।</p>}
                <button disabled={loadingMore} onClick={loadMore} className="btn-ghost"><i className={`fa-solid ${loadingMore ? 'fa-spinner fa-spin' : 'fa-angle-down'}`} /> {loadingMore ? 'লোড হচ্ছে…' : 'আরও খবর'}</button>
              </div>}
            </section>
            <AdSlot position="inline" className="min-h-[90px]" />
            {(d.sections || []).map((s) => (
              <section key={s.category.slug}>
                <h2 className="section-title"><span>{s.category.name}</span><Link to={catPath(s.category.slug)} className="text-sm text-brand font-semibold">সব খবর <i className="fa-solid fa-arrow-right" /></Link></h2>
                <div className="grid gap-5 md:grid-cols-2">
                  <NewsCard n={s.items[0]} />
                  <div className="space-y-4">{s.items.slice(1).map((n) => <NewsCard key={n._id} n={n} variant="row" />)}</div>
                </div>
              </section>
            ))}
            {(d.videos || []).length > 0 && (
              <section>
                <h2 className="section-title"><span><i className="fa-solid fa-circle-play text-brand" /> ভিডিও নিউজ</span></h2>
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{d.videos.map((n) => <NewsCard key={n._id} n={n} />)}</div>
              </section>
            )}
          </div>
          <Sidebar popular={d.popular || []} latest={d.latest || []} />
        </div>
      </div>
    </>
  );
}
