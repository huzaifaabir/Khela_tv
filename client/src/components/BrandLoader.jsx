import { motion } from 'framer-motion';
export default function BrandLoader({ label = 'লোড হচ্ছে…', fullScreen = false }) {
 return <div className={`brand-loader ${fullScreen ? 'brand-loader-screen' : ''}`} role="status" aria-live="polite">
  <div className="brand-loader-mark">
   <motion.span className="brand-loader-ring" animate={{rotate:360}} transition={{repeat:Infinity,duration:1.8,ease:'linear'}} />
   <motion.img src="/logo.png" alt="Khela.tv" className="brand-loader-logo" animate={{scale:[.92,1.04,.92],opacity:[.78,1,.78]}} transition={{repeat:Infinity,duration:1.5,ease:'easeInOut'}} />
  </div>
  <span className="brand-loader-label">{label}</span><span className="brand-loader-track"><span /></span>
 </div>;
}