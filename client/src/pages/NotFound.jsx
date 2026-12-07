import { Link } from 'react-router-dom';
export default function NotFound() {
  return <div className="text-center py-24 px-4"><p className="text-7xl font-extrabold text-brand">৪০৪</p><p className="mt-3 text-lg">দুঃখিত, পাতাটি পাওয়া যায়নি।</p><Link to="/" className="btn-primary mt-6">হোমে ফিরুন</Link></div>;
}
