import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api.js';
const Ctx = createContext({ categories: [], settings: null, ads: [] });
export const useSite = () => useContext(Ctx);
export function SiteProvider({ children }) {
  const [state, setState] = useState({ categories: [], settings: null, ads: [] });
  const reload = useCallback(async () => {
    try {
      const [c, s, a] = await Promise.all([api.get('/categories'), api.get('/settings'), api.get('/ads')]);
      setState({ categories: c.data, settings: s.data, ads: a.data });
    } catch (e) { console.error('Site data failed', e); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return <Ctx.Provider value={{ ...state, reload }}>{children}</Ctx.Provider>;
}
