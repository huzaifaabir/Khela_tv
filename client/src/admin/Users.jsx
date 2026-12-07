import { useEffect, useState } from 'react';
import api, { errMsg } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { Spinner, Modal, Confirm, Field, Toggle, PageHead } from './ui.jsx';
const NEW = { role: 'correspondent', username: '', firstName: '', lastName: '', email: '', password: '', designation: '' };
export default function Users() {
  const toast = useToast();
  const { profile } = useAuth();
  const [users, setUsers] = useState(null);
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);
  const load = () => api.get('/admin/users').then((r) => setUsers(r.data));
  useEffect(() => { load(); }, []);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = async () => {
    try {
      if (form._id) await api.put(`/admin/users/${form._id}`, form); else await api.post('/admin/users', form);
      toast.success('সংরক্ষিত হয়েছে'); setForm(null); load();
    } catch (e) { toast.error(errMsg(e)); }
  };
  const remove = async () => { try { await api.delete(`/admin/users/${del._id}`); toast.success('মুছে ফেলা হয়েছে'); setDel(null); load(); } catch (e) { toast.error(errMsg(e)); setDel(null); } };
  if (!users) return <Spinner />;
  const superCount = users.filter((u) => u.role === 'superadmin' && u.active).length;
  const roleLabel = (role) => role === 'superadmin' ? 'সুপার অ্যাডমিন' : role === 'admin' ? 'অ্যাডমিন' : 'প্রতিনিধি';
  return (
    <>
      <PageHead title="ইউজার ও অ্যাক্সেস"><button className="btn-primary" onClick={() => setForm({ ...NEW })}><i className="fa-solid fa-user-plus" /> নতুন ইউজার</button></PageHead>
      <p className="meta mb-3">সক্রিয় সুপার অ্যাডমিন: {superCount} জন। সর্বনিম্ন একজন সক্রিয় সুপার অ্যাডমিন থাকা বাধ্যতামূলক।</p>
      <div className="card overflow-x-auto"><table className="w-full text-sm min-w-[640px]">
        <thead className="text-left bg-slate-50 dark:bg-night"><tr><th className="p-3">নাম</th><th>ইউজারনেম</th><th>ইমেইল</th><th>অ্যাক্সেস</th><th>অবস্থা</th><th className="p-3 text-right">অ্যাকশন</th></tr></thead>
        <tbody>{users.map((u) => (
          <tr key={u._id} className="border-t border-slate-100 dark:border-night-line">
            <td className="p-3"><b>{u.firstName} {u.lastName}</b><br /><span className="meta">{u.designation}</span></td><td>{u.username}</td><td>{u.email}</td>
            <td><span className={`text-xs px-2 py-0.5 rounded-full ${u.role === 'superadmin' ? 'bg-brand text-white' : 'bg-slate-200 text-slate-700'}`}>{roleLabel(u.role)}</span></td>
            <td>{u.active ? '✔ সক্রিয়' : '✖ নিষ্ক্রিয়'}</td>
            <td className="p-3 text-right whitespace-nowrap"><button className="btn-ghost !p-2" onClick={() => setForm({ ...u, password: '' })}><i className="fa-solid fa-pen" /></button>{u._id !== profile._id && <button className="btn-ghost !p-2 text-red-600 ml-1" onClick={() => setDel(u)}><i className="fa-solid fa-trash" /></button>}</td>
          </tr>))}</tbody></table></div>
      <Modal wide open={!!form} onClose={() => setForm(null)} title={form?._id ? 'ইউজার সম্পাদনা' : 'নতুন ইউজার'}>
        {form && <div className="grid sm:grid-cols-2 gap-3">
          <Field label="অ্যাক্সেস টাইপ"><select className="input" disabled={form._id === profile._id} value={form.role} onChange={(e) => set('role', e.target.value)}><option value="correspondent">প্রতিনিধি</option><option value="admin">অ্যাডমিন</option><option value="superadmin">সুপার অ্যাডমিন</option></select></Field>
          <Field label="ইউজারনেম"><input className="input" disabled={!!form._id} value={form.username} onChange={(e) => set('username', e.target.value)} /></Field>
          <Field label="প্রথম নাম"><input className="input" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} /></Field>
          <Field label="শেষ নাম"><input className="input" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} /></Field>
          <Field label="ইমেইল"><input type="email" className="input" disabled={!!form._id} value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label={form._id ? 'নতুন পাসওয়ার্ড (ঐচ্ছিক)' : 'পাসওয়ার্ড (কমপক্ষে ৮)'}><input type="password" autoComplete="new-password" className="input" value={form.password} onChange={(e) => set('password', e.target.value)} /></Field>
          <div className="sm:col-span-2"><Field label="পদবি (নিউজে দেখাবে)"><input className="input" placeholder="যেমন: ঢাকা জেলা প্রতিনিধি" value={form.designation} onChange={(e) => set('designation', e.target.value)} /></Field></div>
          {form._id && form._id !== profile._id && <Toggle checked={form.active} onChange={(v) => set('active', v)} label="অ্যাকাউন্ট সক্রিয়" />}
          <div className="sm:col-span-2 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setForm(null)}>বাতিল</button><button className="btn-primary" onClick={save}>{form._id ? 'আপডেট' : 'তৈরি করুন'}</button></div>
        </div>}
      </Modal>
      <Confirm open={!!del} onClose={() => setDel(null)} onYes={remove} text={`${del?.email} ইউজারটি মুছে ফেলা হবে। তার প্রকাশিত নিউজ থেকে যাবে।`} />
    </>
  );
}
