import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { Spinner, Modal, Confirm, Field, Toggle, PageHead } from './ui.jsx';

const NEW = { role: 'correspondent', username: '', firstName: '', lastName: '', email: '', designation: '' };
export default function Users() {
  const toast = useToast();
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const [users, setUsers] = useState(null);
  const [invitations, setInvitations] = useState([]);
  const [gmail, setGmail] = useState({ connected: false, email: '' });
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);
  const [inviteDel, setInviteDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const [u, i, g] = await Promise.all([api.get('/admin/users'), api.get('/admin/invitations'), api.get('/gmail/status')]);
    setUsers(u.data); setInvitations(i.data); setGmail(g.data);
  };
  useEffect(() => { load().catch((e) => toast.error(errMsg(e))); }, []);
  useEffect(() => {
    if (params.get('gmail') === 'connected') { toast.success('এই Super Admin-এর Gmail সংযুক্ত হয়েছে'); setParams({}, { replace: true }); load(); }
    else if (params.get('gmail_error')) { toast.error(params.get('gmail_error')); setParams({}, { replace: true }); }
  }, [params]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      if (form._id) await api.put(`/admin/users/${form._id}`, form);
      else await api.post('/admin/users', form);
      toast.success(form._id ? 'ইউজার আপডেট হয়েছে' : 'Invitation পাঠানো হয়েছে');
      setForm(null); await load();
    } catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(false); }
  };
  const connectGmail = async () => {
    try { const { data } = await api.post('/gmail/connect'); window.location.assign(data.url); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const resend = async (id) => { try { await api.post(`/admin/invitations/${id}/resend`); toast.success('Invitation আবার পাঠানো হয়েছে'); await load(); } catch (e) { toast.error(errMsg(e)); } };
  const revoke = async () => { try { await api.delete(`/admin/invitations/${inviteDel._id}`); toast.success('Invitation বাতিল হয়েছে'); setInviteDel(null); await load(); } catch (e) { toast.error(errMsg(e)); setInviteDel(null); } };
  const remove = async () => { try { await api.delete(`/admin/users/${del._id}`); toast.success('মুছে ফেলা হয়েছে'); setDel(null); await load(); } catch (e) { toast.error(errMsg(e)); setDel(null); } };
  if (!users) return <Spinner />;
  const superCount = users.filter((u) => u.role === 'superadmin' && u.active).length;
  const roleLabel = (role) => role === 'superadmin' ? 'সুপার অ্যাডমিন' : role === 'admin' ? 'অ্যাডমিন' : 'প্রতিনিধি';
  return <>
    <PageHead title="ইউজার ও অ্যাক্সেস"><button className="btn-primary" onClick={() => setForm({ ...NEW })}><i className="fa-solid fa-user-plus" /> নতুন ইউজার আমন্ত্রণ</button></PageHead>
    <div className="card p-4 mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><b>Invitation পাঠানোর Gmail</b><p className="meta mt-1">{gmail.connected ? `সংযুক্ত: ${gmail.email}` : 'এই Super Admin-এর Gmail এখনো সংযুক্ত নয়'}</p></div>
      <button className="btn-primary" onClick={connectGmail}>{gmail.connected ? 'Gmail পুনরায় সংযুক্ত করুন' : 'নিজের Gmail সংযুক্ত করুন'}</button>
    </div>
    <p className="meta mb-3">সক্রিয় সুপার অ্যাডমিন: {superCount} জন। সর্বনিম্ন একজন সক্রিয় সুপার অ্যাডমিন থাকা বাধ্যতামূলক।</p>
    <div className="card overflow-x-auto"><table className="w-full text-sm min-w-[640px]">
      <thead className="text-left bg-slate-50 dark:bg-night"><tr><th className="p-3">নাম</th><th>ইউজারনেম</th><th>ইমেইল</th><th>অ্যাক্সেস</th><th>অবস্থা</th><th className="p-3 text-right">অ্যাকশন</th></tr></thead>
      <tbody>{users.map((u) => <tr key={u._id} className="border-t border-slate-100 dark:border-night-line">
        <td className="p-3"><b>{u.firstName} {u.lastName}</b><br /><span className="meta">{u.designation}</span></td><td>{u.username}</td><td>{u.email}</td>
        <td><span className={`text-xs px-2 py-0.5 rounded-full ${u.role === 'superadmin' ? 'bg-brand text-white' : 'bg-slate-200 text-slate-700'}`}>{roleLabel(u.role)}</span></td>
        <td>{u.active ? '✔ সক্রিয়' : '✖ নিষ্ক্রিয়'}</td>
        <td className="p-3 text-right whitespace-nowrap"><button className="btn-ghost !p-2" onClick={() => setForm({ ...u })}><i className="fa-solid fa-pen" /></button>{u._id !== profile._id && <button className="btn-ghost !p-2 text-red-600 ml-1" onClick={() => setDel(u)}><i className="fa-solid fa-trash" /></button>}</td>
      </tr>)}</tbody></table></div>
    <div className="mt-6"><h2 className="font-bold text-lg mb-3">অপেক্ষমাণ Invitation ({invitations.length})</h2>
      {invitations.length ? <div className="card overflow-x-auto"><table className="w-full text-sm min-w-[560px]"><thead className="text-left bg-slate-50 dark:bg-night"><tr><th className="p-3">নাম</th><th>ইমেইল</th><th>অ্যাক্সেস</th><th>মেয়াদ</th><th>অ্যাকশন</th></tr></thead>
        <tbody>{invitations.map((v) => <tr key={v._id} className="border-t border-slate-100 dark:border-night-line"><td className="p-3">{v.firstName} {v.lastName}</td><td>{v.email}</td><td>{roleLabel(v.role)}</td><td>{new Date(v.expiresAt).toLocaleString('bn-BD')}</td><td className="whitespace-nowrap"><button className="btn-ghost !p-2" onClick={() => resend(v._id)} title="আবার পাঠান"><i className="fa-solid fa-rotate" /></button><button className="btn-ghost !p-2 text-red-600" onClick={() => setInviteDel(v)} title="বাতিল"><i className="fa-solid fa-xmark" /></button></td></tr>)}</tbody></table></div> : <p className="meta">কোনো অপেক্ষমাণ Invitation নেই।</p>}
    </div>
    <Modal wide open={!!form} onClose={() => setForm(null)} title={form?._id ? 'ইউজার সম্পাদনা' : 'নতুন ইউজার আমন্ত্রণ'}>
      {form && <div className="grid sm:grid-cols-2 gap-3">
        <Field label="অ্যাক্সেস টাইপ"><select className="input" disabled={form._id === profile._id} value={form.role} onChange={(e) => set('role', e.target.value)}><option value="correspondent">প্রতিনিধি</option><option value="admin">অ্যাডমিন</option><option value="superadmin">সুপার অ্যাডমিন</option></select></Field>
        <Field label="ইউজারনেম"><input className="input" disabled={!!form._id} value={form.username} onChange={(e) => set('username', e.target.value)} /></Field>
        <Field label="প্রথম নাম"><input className="input" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} /></Field>
        <Field label="শেষ নাম"><input className="input" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} /></Field>
        <Field label="ইমেইল"><input type="email" className="input" disabled={!!form._id} value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label="পদবি (নিউজে দেখাবে)"><input className="input" placeholder="যেমন: ঢাকা জেলা প্রতিনিধি" value={form.designation || ''} onChange={(e) => set('designation', e.target.value)} /></Field></div>
        {form._id && form._id !== profile._id && <Toggle checked={form.active} onChange={(v) => set('active', v)} label="অ্যাকাউন্ট সক্রিয়" />}
        <div className="sm:col-span-2 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setForm(null)}>বাতিল</button><button className="btn-primary" disabled={busy} onClick={save}>{busy ? 'অপেক্ষা করুন…' : form._id ? 'আপডেট' : 'Invitation পাঠান'}</button></div>
      </div>}
    </Modal>
    <Confirm open={!!del} onClose={() => setDel(null)} onYes={remove} text={`${del?.email} ইউজারটি মুছে ফেলা হবে। তার প্রকাশিত নিউজ থেকে যাবে।`} />
    <Confirm open={!!inviteDel} onClose={() => setInviteDel(null)} onYes={revoke} text={`${inviteDel?.email} এর Invitation বাতিল করা হবে।`} title="Invitation বাতিল" yes="বাতিল করুন" />
  </>;
}
