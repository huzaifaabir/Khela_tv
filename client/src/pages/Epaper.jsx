import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import api, { asset } from '../services/api.js';
import BrandLoader from '../components/BrandLoader.jsx';

const bnDate = (date) => new Date(date + 'T12:00:00+06:00').toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });

export default function Epaper() {
  const { date, page } = useParams();
  const [archive, setArchive] = useState([]);
  const [issue, setIssue] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true); setError('');
    if (date) {
      api.get(`/epaper/${date}/${page || 1}`).then((r) => { if (alive) setIssue(r.data); })
        .catch((e) => { if (alive) setError(e.response?.data?.message || 'E-Paper পাওয়া যায়নি'); })
        .finally(() => { if (alive) setLoading(false); });
    } else {
      api.get('/epaper/archive').then((r) => { if (alive) setArchive(r.data); })
        .catch(() => { if (alive) setError('E-Paper তালিকা লোড করা যায়নি'); })
        .finally(() => { if (alive) setLoading(false); });
    }
    return () => { alive = false; };
  }, [date, page]);

  if (loading) return <BrandLoader fullScreen />;
  if (error) return <div className="max-w-5xl mx-auto px-4 py-20 text-center"><h1 className="text-xl font-bold">{error}</h1><Link className="btn-primary mt-5" to="/epaper">E-Paper আর্কাইভে ফিরুন</Link></div>;

  if (!date) return (
    <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12">
      <div className="mb-8 text-center"><p className="text-brand font-bold text-sm tracking-widest">KHELA.TV DIGITAL EDITION</p><h1 className="text-3xl sm:text-4xl font-extrabold mt-2">ই-পেপার আর্কাইভ</h1><p className="text-slate-500 mt-2">তারিখ অনুযায়ী Khela.tv-এর ডিজিটাল সংবাদপত্র পড়ুন</p></div>
      {!archive.length ? <div className="card p-10 text-center text-slate-500">এখনো কোনো E-Paper প্রকাশ করা হয়নি।</div> :
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">{archive.map((item) => <Link key={item.date} to={`/epaper/${item.date}/1`} className="card overflow-hidden group hover:-translate-y-1 transition">
          <div className="bg-slate-100 dark:bg-night-line p-5"><div className="bg-white text-slate-900 shadow-lg aspect-[3/4] max-w-[210px] mx-auto p-4 overflow-hidden"><div className="text-center border-b-2 border-red-700 pb-2"><div className="font-black text-2xl text-red-700">KHELA.TV</div><div className="text-[9px] mt-1">দৈনিক ডিজিটাল সংবাদপত্র</div></div><div className="font-bold text-center text-sm mt-3">আজকের গুরুত্বপূর্ণ সংবাদ</div><div className="grid grid-cols-2 gap-2 mt-3">{Array.from({length:6}).map((_,i)=><div key={i} className="h-16 bg-slate-100 rounded-sm" />)}</div></div></div>
          <div className="p-4 flex items-center justify-between"><div><h2 className="font-bold">{bnDate(item.date)}</h2><p className="text-xs text-slate-500 mt-1">{item.pageCount} পৃষ্ঠা</p></div><span className="text-brand font-semibold text-sm">পড়ুন <i className="fa-solid fa-arrow-right ml-1" /></span></div>
        </Link>)}</div>}
    </div>
  );

  const articles = issue?.page?.articles || [];
  const pageNum = Number(page || 1);
  return (
    <div className="bg-slate-100 dark:bg-night min-h-screen py-5 sm:py-8">
      <div className="max-w-6xl mx-auto px-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><div><Link to="/epaper" className="text-brand text-sm font-semibold"><i className="fa-solid fa-arrow-left mr-2" />E-Paper আর্কাইভ</Link><h1 className="text-xl sm:text-2xl font-extrabold mt-1">{bnDate(date)}</h1></div><span className="text-sm text-slate-500">পৃষ্ঠা {pageNum} / {issue.pageCount}</span></div>
        <div className="overflow-x-auto pb-3">
        <motion.section key={pageNum} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="epaper-sheet mx-auto bg-white text-slate-900 shadow-xl" style={{ width: '13.9in', minHeight: '18in', boxSizing: 'border-box', padding: '0.45in' }}>
          <header className="text-center border-b-[5px] border-double border-slate-900 pb-4">
            <div className="text-6xl font-black tracking-tight text-red-700">KHELA.TV</div>
            <div className="text-sm font-semibold mt-1">দৈনিক ডিজিটাল সংবাদপত্র</div>
            <div className="flex justify-between border-y border-slate-400 mt-3 py-1 text-xs"><span>{bnDate(date)}</span><span>পৃষ্ঠা: {pageNum}</span><span>৮ কলামের বিশেষ সংস্করণ</span></div>
          </header>
          {articles.length ? <div className="mt-5" style={{ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', columnGap: '0.14in', rowGap: '0.18in', alignItems: 'start' }}>{articles.map((a, i) => {
            const span = Math.min(8, Math.max(1, Number(a.columnSpan) || (i === 0 ? 4 : 2)));
            return <article key={a.slug} className="border-b border-slate-300 pb-3 min-w-0" style={{ gridColumn: `span ${span} / span ${span}` }}>
            <Link to={`/news/${a.slug}`} className="block group">
              {a.category && <div className="text-[9px] font-bold text-red-700 mb-1">{a.category}</div>}
              <h2 className={`font-extrabold leading-snug group-hover:text-red-700 ${span >= 4 ? 'text-xl' : span === 3 ? 'text-base' : 'text-sm'}`}>{a.title}</h2>
              {a.image && <img src={asset(a.image)} alt={a.title} loading="lazy" className="w-full object-cover mt-2" style={{ maxHeight: span >= 4 ? '2.7in' : '1.65in' }} />}
              {a.excerpt && <p className="text-[10px] leading-[1.55] mt-2 text-justify">{a.excerpt}</p>}
              <span className="inline-block mt-2 text-[9px] text-red-700 font-bold">বিস্তারিত পড়ুন →</span>
            </Link>
          </article>;
          })}</div> : <div className="py-20 text-center text-slate-500">এই পৃষ্ঠায় কোনো সংবাদ নেই।</div>}
          <footer className="mt-8 pt-2 border-t border-slate-400 flex justify-between text-[10px] text-slate-500"><span>Khela.tv — সত্যের সঙ্গে প্রতিদিন</span><span>{pageNum}</span></footer>
        </motion.section>
        </div>
        <div className="flex justify-between items-center max-w-[900px] mx-auto mt-5"><Link className={`btn-ghost ${pageNum <= 1 ? 'pointer-events-none opacity-40' : ''}`} to={`/epaper/${date}/${Math.max(1,pageNum-1)}`}><i className="fa-solid fa-chevron-left mr-2" />আগের পৃষ্ঠা</Link><span className="text-sm text-slate-500">{pageNum} / {issue.pageCount}</span><Link className={`btn-primary ${pageNum >= issue.pageCount ? 'pointer-events-none opacity-40' : ''}`} to={`/epaper/${date}/${Math.min(issue.pageCount,pageNum+1)}`}>পরের পৃষ্ঠা<i className="fa-solid fa-chevron-right ml-2" /></Link></div>
      </div>
    </div>
  );
}
