import { useState } from 'react';
import { Navigate, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { errMsg } from '../services/api.js';
import SEO from '../components/SEO.jsx';
export default function Login() {
  const { profile, login, resetPassword, loading } = useAuth();
  const toast = useToast(); const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  if (!loading && profile) return <Navigate to="/admin" replace />;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await login(f.email.trim(), f.password); nav('/admin'); }
    catch (err) { toast.error(err?.code?.startsWith('auth/') ? 'ইমেইল বা পাসওয়ার্ড ভুল' : errMsg(err)); }
    setBusy(false);
  };
  const forgot = async () => {
    if (!f.email) return toast.error('প্রথমে ইমেইল লিখুন');
    try { await resetPassword(f.email.trim()); toast.success('পাসওয়ার্ড রিসেট লিংক ইমেইলে পাঠানো হয়েছে'); } catch { toast.error('ইমেইল পাঠানো যায়নি'); }
  };
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-10">
      <SEO title="লগইন" />
      <form onSubmit={submit} className="card p-6 sm:p-8 w-full max-w-md space-y-4">
        <div className="text-center"><img src="/logo.png" alt="" className="h-20 mx-auto" /><h1 className="text-2xl font-bold mt-2">লগইন</h1><p className="meta">শুধু অ্যাডমিন ও সুপারঅ্যাডমিনদের জন্য</p></div>
        <div><label className="label">ইমেইল</label><input type="email" required className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" /></div>
        <div><label className="label">পাসওয়ার্ড</label><input type="password" required className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" /></div>
        <button disabled={busy} className="btn-primary w-full">{busy ? 'অপেক্ষা করুন…' : 'লগইন'}</button>
        <div className="flex justify-between text-sm"><button type="button" onClick={forgot} className="text-brand">পাসওয়ার্ড ভুলে গেছেন?</button><Link to="/" className="text-slate-500">← হোম</Link></div>
      </form>
    </div>
  );
}
