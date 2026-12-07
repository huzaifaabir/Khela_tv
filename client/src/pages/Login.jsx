import { useState } from 'react';
import { Navigate, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { errMsg } from '../services/api.js';
import SEO from '../components/SEO.jsx';

const firebaseErrorMessage = (code) => {
  const messages = {
    'auth/invalid-credential': 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।',
    'auth/wrong-password': 'পাসওয়ার্ড সঠিক নয়।',
    'auth/user-not-found': 'এই ইমেইলে কোনো Firebase অ্যাকাউন্ট পাওয়া যায়নি।',
    'auth/invalid-email': 'সঠিক ইমেইল ঠিকানা লিখুন।',
    'auth/user-disabled': 'এই Firebase অ্যাকাউন্টটি নিষ্ক্রিয়।',
    'auth/too-many-requests': 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
    'auth/network-request-failed': 'ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
    'auth/operation-not-allowed': 'Firebase Console-এ Email/Password sign-in চালু করা নেই।',
    'auth/api-key-not-valid': 'Firebase client API key সঠিক নয়। client/.env পরীক্ষা করুন।',
  };
  return messages[code] || 'ইমেইল বা পাসওয়ার্ড যাচাই করা যায়নি।';
};

export default function Login() {
  const { profile, login, resetPassword, loading } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (!loading && profile) return <Navigate to="/admin" replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await login(f.email.trim(), f.password);
      nav('/admin', { replace: true });
    } catch (err) {
      const code = err?.code || '';
      const status = err?.response?.status;
      let message;

      if (code.startsWith('auth/')) {
        message = firebaseErrorMessage(code);
      } else if (status === 403) {
        message = errMsg(err) || 'এই অ্যাকাউন্টের অ্যাডমিন প্রবেশাধিকার নেই।';
      } else if (status === 503) {
        message = errMsg(err) || 'সার্ভারের Firebase configuration ঠিক নেই।';
      } else if (status === 401) {
        message = errMsg(err) || 'সার্ভার সেশন যাচাই করতে পারেনি। Firebase Admin credentials পরীক্ষা করুন।';
      } else if (!err?.response) {
        message = 'সার্ভারের সঙ্গে সংযোগ করা যাচ্ছে না। Backend চালু আছে কি না পরীক্ষা করুন।';
      } else {
        message = errMsg(err);
      }

      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!f.email.trim()) return toast.error('প্রথমে ইমেইল লিখুন');
    try {
      await resetPassword(f.email.trim());
      toast.success('পাসওয়ার্ড রিসেট লিংক ইমেইলে পাঠানো হয়েছে');
    } catch (err) {
      toast.error(firebaseErrorMessage(err?.code) || 'ইমেইল পাঠানো যায়নি');
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-10">
      <SEO title="লগইন" />
      <form onSubmit={submit} className="card p-6 sm:p-8 w-full max-w-md space-y-4">
        <div className="text-center">
          <img src="/logo.png" alt="খেলা টিভি" className="h-20 mx-auto" />
          <h1 className="text-2xl font-bold mt-2">লগইন</h1>
          <p className="meta">শুধু অ্যাডমিন ও সুপারঅ্যাডমিনদের জন্য</p>
        </div>

        <div>
          <label htmlFor="login-email" className="label">ইমেইল</label>
          <input
            id="login-email"
            type="email"
            required
            className="input"
            value={f.email}
            onChange={(e) => setF({ ...f, email: e.target.value })}
            autoComplete="username"
            autoFocus
          />
        </div>

        <div>
          <label htmlFor="login-password" className="label">পাসওয়ার্ড</label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              className="input pr-12"
              value={f.password}
              onChange={(e) => setF({ ...f, password: e.target.value })}
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand rounded"
              aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
              aria-pressed={showPassword}
              title={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
            >
              {showPassword ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 3l18 18" />
                  <path d="M10.6 10.6a2 2 0 002.8 2.8" />
                  <path d="M9.9 5.2A11 11 0 0112 5c5 0 9 7 9 7a15 15 0 01-3.1 3.8" />
                  <path d="M6.2 6.2C3.5 8 2 12 2 12s4 7 10 7a10 10 0 004-.8" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
        </div>

        <button disabled={busy} className="btn-primary w-full">
          {busy ? 'অপেক্ষা করুন…' : 'লগইন'}
        </button>

        <div className="flex justify-between text-sm">
          <button type="button" onClick={forgot} className="text-brand">
            পাসওয়ার্ড ভুলে গেছেন?
          </button>
          <Link to="/" className="text-slate-500">← হোম</Link>
        </div>
      </form>
    </div>
  );
}
