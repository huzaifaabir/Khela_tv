import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../services/api.js';

export default function AcceptInvite() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [invite, setInvite] = useState(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!token) { setError('Invitation লিংকটি সঠিক নয়'); return; }
    api.get('/invitations/' + encodeURIComponent(token)).then((r) => setInvite(r.data)).catch((e) => setError(errMsg(e)));
  }, [token]);
  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (password.length < 8) return setError('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে');
    if (password !== confirm) return setError('দুটি পাসওয়ার্ড মিলছে না');
    setBusy(true);
    try { await api.post('/invitations/accept', { token, password }); setDone(true); }
    catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  };
  return <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4"><section className="card w-full max-w-md p-6">
    <h1 className="text-2xl font-bold mb-2">Khela TV অ্যাকাউন্ট সেটআপ</h1>
    {done ? <><p className="text-emerald-700 my-5">আপনার অ্যাকাউন্ট সক্রিয় হয়েছে। এখন লগইন করতে পারবেন।</p><Link className="btn-primary inline-block" to="/admin">অ্যাডমিন লগইন</Link></> :
      invite ? <><p className="meta mb-4">{invite.email} · {invite.role === 'superadmin' ? 'সুপার অ্যাডমিন' : invite.role === 'admin' ? 'অ্যাডমিন' : 'প্রতিনিধি'}</p>
        <form onSubmit={submit} className="space-y-4">
          <label className="block"><span className="label">নতুন পাসওয়ার্ড</span><input className="input" type="password" minLength="8" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <label className="block"><span className="label">পাসওয়ার্ড নিশ্চিত করুন</span><input className="input" type="password" minLength="8" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'অ্যাকাউন্ট তৈরি হচ্ছে…' : 'পাসওয়ার্ড সেট করে অ্যাকাউন্ট চালু করুন'}</button>
        </form></> : <p className="text-red-600 my-5">{error || 'Invitation যাচাই হচ্ছে…'}</p>}
  </section></main>;
}
