import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../services/api.js';
import ArticleView from '../components/ArticleView.jsx';
import { Spinner } from './ui.jsx';
export default function Preview() {
  const { id } = useParams();
  const [a, setA] = useState(null);
  useEffect(() => { api.get(`/admin/news/${id}`).then((r) => setA({ ...r.data, subcategoryName: r.data.category.subcategories?.find((s) => s._id === r.data.subcategory)?.name, publishedAt: r.data.publishedAt || r.data.updatedAt })); }, [id]);
  if (!a) return <Spinner />;
  return <div className="bg-slate-50 dark:bg-night rounded-xl"><div className="bg-amber-100 text-amber-900 text-sm p-3 rounded-t-xl flex justify-between"><span><i className="fa-solid fa-eye" /> প্রিভিউ মোড — এটি এখনও প্রকাশিত নয়</span><Link to={`/admin/news/${id}/edit`} className="font-semibold underline">← সম্পাদনায় ফিরুন</Link></div><ArticleView article={a} preview /></div>;
}
