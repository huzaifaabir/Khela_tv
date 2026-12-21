import axios from 'axios';
import { auth } from './firebase.js';
const origin = import.meta.env.VITE_API_ORIGIN || '';
const api = axios.create({ baseURL: origin + '/api' });
api.interceptors.request.use(async (cfg) => {
  const u = auth.currentUser;
  if (u) cfg.headers.Authorization = `Bearer ${await u.getIdToken()}`;
  return cfg;
});
export const errMsg = (e) => e?.response?.data?.message || e?.message || 'কিছু একটা ভুল হয়েছে';
export const asset = (u = '') => (u.startsWith('/uploads') ? origin + u : u);
export default api;

export const videoThumbnail = (u = '', second = 3) => u ? `${asset(u).replace(/\/+$/, '')}/ik-thumbnail.jpg?tr=so-${second},w-640` : '';
