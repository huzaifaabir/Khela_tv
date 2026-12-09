import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import BrandLoader from './components/BrandLoader.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import Home from './pages/Home.jsx';
const Category = lazy(() => import('./pages/Category.jsx'));
const Article = lazy(() => import('./pages/Article.jsx'));
const Search = lazy(() => import('./pages/Search.jsx'));
const Epaper = lazy(() => import('./pages/Epaper.jsx'));
import { Navigate } from 'react-router-dom';
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));
export default function App() {
  return (
    <Suspense fallback={<BrandLoader fullScreen label="পাতা প্রস্তুত হচ্ছে…" />}>
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/category/:slug/:sub?" element={<Category />} />
        <Route path="/news/:slug" element={<Article />} />
        <Route path="/search" element={<Search />} />
        <Route path="/epaper" element={<Epaper />} />
        <Route path="/epaper/:date/:page?" element={<Epaper />} />
        <Route path="/login" element={<Navigate to="/admin" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/admin/*" element={<Suspense fallback={<BrandLoader fullScreen label="পাতা প্রস্তুত হচ্ছে…" />}><AdminApp /></Suspense>} />
    </Routes>
    </Suspense>
  );
}
