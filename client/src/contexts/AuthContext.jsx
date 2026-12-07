import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../services/firebase.js';
import api from '../services/api.js';
const Ctx = createContext();
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const loadProfile = async () => { const { data } = await api.get('/admin/me'); setProfile(data); return data; };
  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (!u) { setProfile(null); setLoading(false); return; }
    try { await loadProfile(); } catch { await signOut(auth); setProfile(null); }
    setLoading(false);
  }), []);
  const login = async (email, password) => {
    await signInWithEmailAndPassword(auth, email, password);
    try { return await loadProfile(); } catch (e) { await signOut(auth); throw e; }
  };
  const logout = () => signOut(auth);
  const resetPassword = (email) => sendPasswordResetEmail(auth, email);
  return <Ctx.Provider value={{ profile, setProfile, loading, login, logout, resetPassword, isSuper: profile?.role === 'superadmin' }}>{children}</Ctx.Provider>;
}
