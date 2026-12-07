import { AnimatePresence, motion } from 'framer-motion';
export const Spinner = () => <div className="py-16 text-center text-brand"><i className="fa-solid fa-circle-notch fa-spin text-2xl" /></div>;
export function Modal({ open, onClose, title, children, wide }) {
  return (
    <AnimatePresence>{open && (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <motion.div initial={{ scale: 0.95, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }} className={`card w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto p-5`}>
          <div className="flex justify-between items-center mb-4"><h3 className="font-bold text-lg">{title}</h3><button onClick={onClose}><i className="fa-solid fa-xmark" /></button></div>
          {children}
        </motion.div>
      </motion.div>)}</AnimatePresence>
  );
}
export function Confirm({ open, onClose, onYes, title = 'নিশ্চিত করুন', text, yes = 'হ্যাঁ, মুছুন', children }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="mb-4 text-sm">{text}</p>{children}
      <div className="flex justify-end gap-2 mt-4"><button className="btn-ghost" onClick={onClose}>বাতিল</button><button className="btn-danger" onClick={onYes}>{yes}</button></div>
    </Modal>
  );
}
export const Field = ({ label, children, hint }) => <div><label className="label">{label}</label>{children}{hint && <p className="meta mt-1">{hint}</p>}</div>;
export const Toggle = ({ checked, onChange, label }) => (
  <label className="inline-flex items-center gap-2 cursor-pointer text-sm"><input type="checkbox" className="w-4 h-4 accent-[#D4101C]" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>
);
export const Badge = ({ status, publishedAt }) => {
  const sched = status === 'published' && new Date(publishedAt) > new Date();
  const [t, c] = status === 'draft' ? ['ড্রাফট', 'bg-slate-200 text-slate-700'] : sched ? ['নির্ধারিত', 'bg-amber-100 text-amber-800'] : ['প্রকাশিত', 'bg-emerald-100 text-emerald-800'];
  return <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${c}`}>{t}</span>;
};
export const PageHead = ({ title, children }) => <div className="flex flex-wrap items-center justify-between gap-3 mb-5"><h1 className="text-2xl font-bold">{title}</h1><div className="flex gap-2">{children}</div></div>;
