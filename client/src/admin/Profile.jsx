import { useState } from 'react';
import api, { errMsg } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { Field, PageHead } from './ui.jsx';
export default function Profile() {
  const { profile, setProfile, resetPassword } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ firstName: profile.firstName, lastName: profile.lastName, designation: profile.designation });
  const save = async () => { try { const { data } = await api.put('/admin/me', f); setProfile(data); toast.success('প্রোফাইল আপডেট হয়েছে'); } catch (e) { toast.error(errMsg(e)); } };
  return (<>
    <PageHead title="প্রোফাইল" />
    <div className="card p-4 max-w-xl space-y-3">
      <Field label="ইমেইল"><input className="input" disabled value={profile.email} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="প্রথম নাম"><input className="input" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></Field><Field label="শেষ নাম"><input className="input" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} /></Field></div>
      <Field label="পদবি"><input className="input" value={f.designation} onChange={(e) => setF({ ...f, designation: e.target.value })} /></Field>
      <div className="flex gap-2"><button className="btn-primary" onClick={save}>সংরক্ষণ</button><button className="btn-ghost" onClick={async () => { await resetPassword(profile.email); toast.success('পাসওয়ার্ড বদলানোর লিংক ইমেইলে পাঠানো হয়েছে'); }}>পাসওয়ার্ড বদলান</button></div>
    </div>
  </>);
}
