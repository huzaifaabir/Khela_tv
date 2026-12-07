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

export default function AdminApp() {
  const { profile, loading, isSuper } = useAuth();
  if (loading) return <div className="p-10 text-center">লোড হচ্ছে…</div>;
  if (!profile) return <Navigate to="/login" replace />;
  const S = ({ children }) => (isSuper ? children : <Navigate to="/admin" replace />);
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="news" element={<NewsList />} />
        <Route path="news/new" element={<NewsForm />} />
        <Route path="news/:id/edit" element={<NewsForm />} />
        <Route path="preview/:id" element={<Preview />} />
        <Route path="categories" element={<S><Categories mode="cats" /></S>} />
        <Route path="subcategories" element={<S><Categories mode="subs" /></S>} />
        <Route path="users" element={<S><Users /></S>} />
        <Route path="social" element={<S><SocialSettings /></S>} />
        <Route path="footer" element={<S><FooterSettings /></S>} />
        <Route path="editorial" element={<S><EditorialSettings /></S>} />
        <Route path="settings" element={<S><SiteSettings /></S>} />
        <Route path="photocard" element={<S><PhotoCardSettings /></S>} />
        <Route path="ads" element={<S><AdsSettings /></S>} />
        <Route path="profile" element={<Profile />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
