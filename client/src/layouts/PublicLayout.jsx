import { Outlet } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';

export default function PublicLayout() {
  return (
    <div className="victory-theme min-h-screen flex flex-col">
      <Header />
      <div className="victory-banner no-print" role="banner" aria-label="মহান বিজয় দিবস">
        <div className="victory-banner-inner">
          <span className="victory-flag" aria-hidden="true"><span /></span>
          <div className="victory-banner-copy">
            <span className="victory-kicker">১৬ ডিসেম্বর · মহান বিজয় দিবস</span>
            <strong>শ্রদ্ধা ও গৌরবে স্মরণ করি বীর শহীদদের</strong>
            <span className="victory-subtitle">লাল-সবুজের চেতনায় এগিয়ে যাক বাংলাদেশ</span>
          </div>
          <span className="victory-star" aria-hidden="true">✦</span>
        </div>
      </div>
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
