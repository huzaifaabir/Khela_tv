import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout.jsx';
import Home from './pages/Home.jsx';
import Category from './pages/Category.jsx';
import Article from './pages/Article.jsx';
import Search from './pages/Search.jsx';
import { Navigate } from 'react-router-dom';
import NotFound from './pages/NotFound.jsx';
import AcceptInvite from './pages/AcceptInvite.jsx';
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));
export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/category/:slug/:sub?" element={<Category />} />
        <Route path="/news/:slug" element={<Article />} />
        <Route path="/search" element={<Search />} />
        <Route path="/login" element={<Navigate to="/admin" replace />} />
        <Route path="/accept-invite" element={<AcceptInvite />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/admin/*" element={<Suspense fallback={<div className="p-10 text-center">লোড হচ্ছে…</div>}><AdminApp /></Suspense>} />
    </Routes>
  );
}
