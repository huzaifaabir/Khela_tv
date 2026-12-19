import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import AdminLayout from './AdminLayout.jsx';
import Login from '../pages/Login.jsx';
import BrandLoader from '../components/BrandLoader.jsx';
const Dashboard = lazy(() => import('./Dashboard.jsx'));
const Calendar = lazy(() => import('./Calendar.jsx'));
const NewsList = lazy(() => import('./NewsList.jsx'));
const NewsForm = lazy(() => import('./NewsForm.jsx'));
const Preview = lazy(() => import('./Preview.jsx'));
const Categories = lazy(() => import('./Categories.jsx'));
const Users = lazy(() => import('./Users.jsx'));
const PhotoCardSettings = lazy(() => import('./PhotoCardSettings.jsx'));
const Profile = lazy(() => import('./Profile.jsx'));
const SocialSettings = lazy(() => import('./Settings.jsx').then((m) => ({ default: m.SocialSettings })));
const FooterSettings = lazy(() => import('./Settings.jsx').then((m) => ({ default: m.FooterSettings })));
const EditorialSettings = lazy(() => import('./Settings.jsx').then((m) => ({ default: m.EditorialSettings })));
const SiteSettings = lazy(() => import('./Settings.jsx').then((m) => ({ default: m.SiteSettings })));
const AdsSettings = lazy(() => import('./Settings.jsx').then((m) => ({ default: m.AdsSettings })));

export default function AdminApp() {
  const { profile, loading, isSuper } = useAuth();
  const isAdmin = profile?.role === 'admin' || isSuper;
  if (loading) return <BrandLoader fullScreen />;
  if (!profile) return <Login />;
  const A = ({ children }) => (isAdmin ? children : <Navigate to="/admin" replace />);
  const S = ({ children }) => (isSuper ? children : <Navigate to="/admin" replace />);
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="calendar" element={<A><Calendar /></A>} />
        <Route path="news" element={<NewsList />} />
        <Route path="news/new" element={<NewsForm />} />
        <Route path="news/:id/edit" element={<NewsForm />} />
        <Route path="preview/:id" element={<Preview />} />
        <Route path="categories" element={<A><Categories mode="cats" /></A>} />
        <Route path="subcategories" element={<A><Categories mode="subs" /></A>} />
        <Route path="users" element={<S><Users /></S>} />
        <Route path="social" element={<A><SocialSettings /></A>} />
        <Route path="footer" element={<A><FooterSettings /></A>} />
        <Route path="editorial" element={<A><EditorialSettings /></A>} />
        <Route path="settings" element={<A><SiteSettings /></A>} />
        <Route path="photocard" element={<S><PhotoCardSettings /></S>} />
        <Route path="ads" element={<S><AdsSettings /></S>} />
        <Route path="profile" element={<A><Profile /></A>} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
