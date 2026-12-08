import { useRef, useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { auth } from '../services/firebase.js';
import api, { asset, errMsg } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { Field, PageHead } from './ui.jsx';
import { uploadFile } from './uploadFile.js';

export default function Profile() {
  const { profile, setProfile } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);
  const [f, setF] = useState({ firstName: profile.firstName, lastName: profile.lastName, designation: profile.designation, imageUrl: profile.imageUrl || '' });
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);

  const save = async () => {
    try {
      const { data } = await api.put('/admin/me', f);
      setProfile(data);
      toast.success('প্রোফাইল আপডেট হয়েছে');
    } catch (e) { toast.error(errMsg(e)); }
  };

  const pickImage = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('শুধু ছবি নির্বাচন করুন');
    try {
      const data = await uploadFile(file);
      setF((v) => ({ ...v, imageUrl: data.url }));
      toast.success('ছবি আপলোড হয়েছে; প্রোফাইল সংরক্ষণ করুন');
    } catch (e) { toast.error(errMsg(e)); }
  };

  const changePass = async () => {
    if (!oldPass || newPass.length < 8) return toast.error('বর্তমান পাসওয়ার্ড দিন এবং নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের করুন');
    if (newPass !== confirmPass) return toast.error('নতুন পাসওয়ার্ড দুটি মিলছে না');
    setBusy(true);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('আবার লগইন করুন');
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(profile.email, oldPass));
      await updatePassword(user, newPass);
      setOldPass(''); setNewPass(''); setConfirmPass('');
      toast.success('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে');
    } catch (e) {
      toast.error(e.code === 'auth/wrong-password' || e.code === 'auth/invalid-credential'
        ? 'বর্তমান পাসওয়ার্ড সঠিক নয়'
        : e.code === 'auth/weak-password' ? 'নতুন পাসওয়ার্ড আরও শক্তিশালী করুন' : errMsg(e));
    } finally { setBusy(false); }
  };

  return (<>
    <PageHead title="প্রোফাইল" />
    <div className="card p-4 max-w-xl space-y-3">
      <Field label="প্রোফাইল ছবি">
        <div className="flex items-center gap-4">
          {f.imageUrl
            ? <img src={asset(f.imageUrl)} alt="প্রোফাইল" className="w-20 h-20 rounded-full object-cover" />
            : <div className="w-20 h-20 rounded-full bg-slate-200 dark:bg-night-line flex items-center justify-center"><i className="fa-solid fa-user text-2xl text-slate-500" /></div>}
          <div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => { pickImage(e.target.files[0]); e.target.value = ''; }} />
            <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>ছবি নির্বাচন করুন</button>
            <p className="meta mt-1">JPG, PNG, WEBP বা GIF</p>
          </div>
        </div>
      </Field>
      <Field label="ইমেইল"><input className="input" disabled value={profile.email} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="প্রথম নাম"><input className="input" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></Field>
        <Field label="শেষ নাম"><input className="input" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} /></Field>
      </div>
      <Field label="পদবি"><input className="input" value={f.designation} onChange={(e) => setF({ ...f, designation: e.target.value })} /></Field>
      <button className="btn-primary" onClick={save}>প্রোফাইল সংরক্ষণ</button>
    </div>
    <div className="card p-4 max-w-xl mt-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold">পাসওয়ার্ড পরিবর্তন</h3>
        <button type="button" className="btn-primary" onClick={() => setShowPasswordForm((v) => !v)}>
          {showPasswordForm ? 'বন্ধ করুন' : 'পাসওয়ার্ড পরিবর্তন করুন'}
        </button>
      </div>
      {showPasswordForm && (
        <div className="space-y-3 mt-4">
          <Field label="বর্তমান পাসওয়ার্ড"><input type="password" autoComplete="current-password" className="input" value={oldPass} onChange={(e) => setOldPass(e.target.value)} /></Field>
          <Field label="নতুন পাসওয়ার্ড"><input type="password" autoComplete="new-password" className="input" value={newPass} onChange={(e) => setNewPass(e.target.value)} /></Field>
          <Field label="নতুন পাসওয়ার্ড নিশ্চিত করুন"><input type="password" autoComplete="new-password" className="input" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} /></Field>
          <button disabled={busy} className="btn-primary" onClick={changePass}>{busy ? 'পরিবর্তন হচ্ছে…' : 'পাসওয়ার্ড পরিবর্তন করুন'}</button>
        </div>
      )}
    </div>
  </>);
}
