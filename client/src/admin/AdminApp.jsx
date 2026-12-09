import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import AdminLayout from './AdminLayout.jsx';
import Dashboard from './Dashboard.jsx';
import NewsList from './NewsList.jsx';
import NewsForm from './NewsForm.jsx';
import Preview from './Preview.jsx';
import Categories from './Categories.jsx';
import Users from './Users.jsx';
import PhotoCardSettings from './PhotoCardSettings.jsx';
import { SocialSettings, FooterSettings, EditorialSettings, SiteSettings, AdsSettings } from './Settings.jsx';
import Profile from './Profile.jsx';
import Login from '../pages/Login.jsx';
import BrandLoader from '../components/BrandLoader.jsx';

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
        <Route path="profile" element={<Profile />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
