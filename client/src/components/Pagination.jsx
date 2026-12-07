import { bn } from '../utils/format.js';
export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  return (
    <div className="flex justify-center gap-1 mt-8 flex-wrap">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)} className="btn-ghost !px-3"><i className="fa-solid fa-angle-left" /></button>
      {nums.map((p, i) => <span key={p} className="flex items-center">{i > 0 && nums[i - 1] !== p - 1 && <span className="px-1">…</span>}<button onClick={() => onChange(p)} className={`btn !px-3 ${p === page ? 'bg-brand text-white' : 'btn-ghost'}`}>{bn(p)}</button></span>)}
      <button disabled={page >= pages} onClick={() => onChange(page + 1)} className="btn-ghost !px-3"><i className="fa-solid fa-angle-right" /></button>
    </div>
  );
}
