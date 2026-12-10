import React, { useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import '@fortawesome/fontawesome-free/css/all.min.css';
import './index.css';
import App from './App.jsx';
import { ThemeProvider } from './contexts/ThemeContext.jsx';
import { AuthProvider } from './contexts/AuthContext.jsx';
import { SiteProvider } from './contexts/SiteContext.jsx';
import { ToastProvider } from './components/Toast.jsx';

function AppBootstrap() {
  useEffect(() => {
    document.getElementById('boot-loader')?.remove();
  }, []);
  return <App />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider><BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><ThemeProvider><ToastProvider><AuthProvider><SiteProvider><AppBootstrap /></SiteProvider></AuthProvider></ToastProvider></ThemeProvider></BrowserRouter></HelmetProvider>
  </React.StrictMode>
);
