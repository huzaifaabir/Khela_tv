import { useCallback, useEffect, useRef, useState } from 'react';
import './ArticleEpaper.css';
import { Link, useParams } from 'react-router-dom';
import api, { asset } from '../services/api.js';
import { fmtShort } from '../utils/format.js';
import NotFound from './NotFound.jsx';
import { useSite } from '../contexts/SiteContext.jsx';

const EXPORT_WIDTH = 600;
const EXPORT_SCALE = 2;

function waitForImages(root) {
  return Promise.all([...root.querySelectorAll('img')].map(async (img) => {
    if (!img.complete) await new Promise((resolve, reject) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', () => reject(new Error('একটি ছবি লোড হয়নি।')), { once: true });
    });
    if (!img.naturalWidth) throw new Error('একটি ছবি লোড হয়নি।');
    if (img.decode) await img.decode().catch(() => {});
  }));
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('ছবি প্রস্তুত করা যায়নি।'));
    reader.readAsDataURL(blob);
  });
}

async function inlineImages(source, clone) {
  const originals = [...source.querySelectorAll('img')];
  const copies = [...clone.querySelectorAll('img')];
  await Promise.all(copies.map(async (copy, index) => {
    const original = originals[index];
    // Never let the browser select a remote srcset candidate during SVG rasterization.
    copy.removeAttribute('srcset');
    copy.removeAttribute('sizes');
    const url = original.currentSrc || original.src;
    if (!url || url.startsWith('data:')) {
      copy.src = url;
      return;
    }
    try {
      const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!response.ok) throw new Error('image fetch failed');
      copy.src = await blobToDataUrl(await response.blob());
    } catch {
      throw new Error('একটি ছবি PNG-তে যুক্ত করা যায়নি। ছবির সার্ভারে CORS অনুমতি থাকতে হবে।');
    }
    copy.removeAttribute('srcset');
  }));
}

function sanitizeExportClone(clone) {
  // Keep the export self-contained: remove embedded elements and authored stylesheets.
  clone.querySelectorAll('iframe, video, audio, object, embed, link, style').forEach((node) => node.remove());

  // Remove every non-data resource reference except same-document SVG fragments.
  clone.querySelectorAll('*').forEach((node) => {
    [...node.attributes].forEach((attribute) => {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();
      if (name === 'srcset' || name === 'sizes' || name === 'poster') {
        node.removeAttribute(attribute.name);
        return;
      }
      if (name === 'href' || name === 'xlink:href' || name === 'src') {
        if (value && !value.startsWith('data:') && !(name.includes('href') && value.startsWith('#'))) {
          node.removeAttribute(attribute.name);
        }
        return;
      }
      if (/url\\s*\\(/i.test(value)) {
        const safeValue = value.replace(/url\\(\\s*(['"]?)(?!data:|#)[^)]+\\)/gi, 'none');
        node.setAttribute(attribute.name, safeValue);
      }
    });
  });

  // SVG paint/filter references can point to external documents too.
  clone.querySelectorAll('svg image, svg use, svg feImage').forEach((node) => {
    for (const attribute of ['href', 'xlink:href']) {
      const value = node.getAttribute(attribute);
      if (value && !value.startsWith('#') && !value.startsWith('data:')) node.removeAttribute(attribute);
    }
  });
}

function copyComputedStyles(source, clone) {
  const computed = window.getComputedStyle(source);
  for (const property of computed) {
    const value = computed.getPropertyValue(property);
    // External CSS images can taint the canvas when the SVG is rasterized.
    if (/url\s*\(/i.test(value) && !/^url\(\s*["']?data:/i.test(value.trim())) continue;
    clone.style.setProperty(property, value, computed.getPropertyPriority(property));
  }
  [...source.children].forEach((child, index) => {
    if (clone.children[index]) copyComputedStyles(child, clone.children[index]);
  });
}

async function loadFontCss() {
  const link = document.getElementById('google-bengali-fonts');
  if (!link?.href) return '';
  try {
    const response = await fetch(link.href, { mode: 'cors', credentials: 'omit' });
    if (!response.ok) return '';
    let css = await response.text();
    const matches = [...css.matchAll(/url\((['"]?)(.*?)\1\)/g)];
    for (const match of matches) {
      const remoteUrl = match[2];
      let replacement = 'local("Arial")';
      try {
        const fontResponse = await fetch(remoteUrl, { mode: 'cors', credentials: 'omit' });
        if (fontResponse.ok) {
          const dataUrl = await blobToDataUrl(await fontResponse.blob());
          replacement = 'url("' + dataUrl + '")';
        }
      } catch {
        // Use a local fallback rather than leaving a cross-origin font URL.
      }
      css = css.replace(match[0], replacement);
    }
    return css;
  } catch {
    return '';
  }
}

function normalizeEpaperContent(html = '') {
  const parsed = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const body = parsed.body.firstElementChild;
  if (!body) return '';

  body.querySelectorAll('p').forEach((paragraph) => {
    const text = (paragraph.textContent || '').replace(/[\s\u00a0\u200b\u200c\u200d\ufeff]/g, '');
    const hasMedia = paragraph.querySelector('img,video,iframe,svg');
    if (!text && !hasMedia) paragraph.remove();
  });
  body.querySelectorAll(':scope > br').forEach((lineBreak) => lineBreak.remove());
  return body.innerHTML;
}

function compactNewspaperParagraphs(root) {
  const body = root.querySelector('.newspaper-body');
  if (!body) return;

  body.querySelectorAll('p').forEach((paragraph) => {
    const text = (paragraph.textContent || '').replace(/[\s\u00a0\u200b\u200c\u200d\ufeff]/g, '');
    const hasMedia = paragraph.querySelector('img,video,iframe,svg');
    if (!text && !hasMedia) {
      paragraph.remove();
      return;
    }
    paragraph.style.setProperty('display', 'block', 'important');
    paragraph.style.setProperty('margin', '0', 'important');
    paragraph.style.setProperty('padding', '0', 'important');
    paragraph.style.setProperty('font-size', '16px', 'important');
    paragraph.style.setProperty('line-height', '1.2', 'important');
  });

  body.querySelectorAll(':scope > br').forEach((lineBreak) => lineBreak.remove());
  body.style.setProperty('font-size', '16px', 'important');
  body.style.setProperty('line-height', '1.2', 'important');
  body.style.setProperty('margin', '0', 'important');
  body.style.setProperty('padding', '0', 'important');
}

function getClippingHeight(node) {
  const style = window.getComputedStyle(node);
  return Math.ceil(node.scrollHeight + (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0));
}

async function renderClippingPng(node) {
  if (!node) throw new Error('নিউজ ক্লিপিং প্রস্তুত নয়।');
  if (document.fonts?.ready) await document.fonts.ready;
  await waitForImages(node);

  const height = getClippingHeight(node);
  if (!height) throw new Error('নিউজ ক্লিপিংয়ের উচ্চতা নির্ধারণ করা যায়নি।');

  const clone = node.cloneNode(true);
  copyComputedStyles(node, clone);
  sanitizeExportClone(clone);
  compactNewspaperParagraphs(clone);
  clone.style.width = `${EXPORT_WIDTH}px`;
  clone.style.minWidth = `${EXPORT_WIDTH}px`;
  clone.style.maxWidth = `${EXPORT_WIDTH}px`;
  clone.style.height = `${height}px`;
  clone.style.margin = '0';
  clone.style.transform = 'none';
  clone.style.position = 'static';
  await inlineImages(node, clone);

  const fontCss = await loadFontCss();
  const markup = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${EXPORT_WIDTH}" height="${height}" viewBox="0 0 ${EXPORT_WIDTH} ${height}"><foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>${fontCss.replace(/<\/style/gi, '<\\/style')}</style>${markup}</div></foreignObject></svg>`;
  const svgUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = svgUrl;
    await image.decode();
    const canvas = document.createElement('canvas');
    const outputScale = Math.min(
      EXPORT_SCALE,
      32767 / height,
      Math.sqrt(268000000 / (EXPORT_WIDTH * height)),
    );
    canvas.width = Math.floor(EXPORT_WIDTH * outputScale);
    canvas.height = Math.floor(height * outputScale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('PNG ক্যানভাস তৈরি করা যায়নি।');
    context.scale(outputScale, outputScale);
    context.drawImage(image, 0, 0, EXPORT_WIDTH, height);
    const blob = await new Promise((resolve, reject) => canvas.toBlob(
      (result) => result ? resolve(result) : reject(new Error('PNG তৈরি করা যায়নি।')),
      'image/png',
    ));
    return blob;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function ArticleEpaper() {
  const { slug } = useParams();
  const { settings } = useSite();
  const sheetRef = useRef(null);
  const stageRef = useRef(null);
  const [article, setArticle] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [pngBlob, setPngBlob] = useState(null);
  const [scale, setScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(0);

  const fetchArticle = useCallback(async () => {
    setError('');
    setPngBlob(null);
    try {
      const response = await api.get(`/news/${encodeURIComponent(slug)}`);
      setArticle(response.data.article);
      setNotFound(false);
      return response.data.article;
    } catch (e) {
      if (e.response?.status === 404) setNotFound(true);
      else setError('ই-পেপার তৈরি করা যায়নি। আবার চেষ্টা করুন।');
      return null;
    }
  }, [slug]);

  useEffect(() => { fetchArticle(); }, [fetchArticle]);

  useEffect(() => {
    const stage = stageRef.current;
    const sheet = sheetRef.current;
    if (!stage || !sheet) return undefined;
    const update = () => {
      const width = stage.clientWidth || EXPORT_WIDTH;
      setScale(Math.min(1, width / EXPORT_WIDTH));
      setSheetHeight(getClippingHeight(sheet));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [article]);

  const makePng = useCallback(async (download = true) => {
    setBusy(true);
    setNotice('');
    try {
      const blob = await renderClippingPng(sheetRef.current);
      setPngBlob(blob);
      if (download) downloadBlob(blob, `khela-tv-epaper-${article?.slug || 'news'}.png`);
      setNotice(download ? 'উচ্চ রেজল্যুশনের PNG তৈরি ও ডাউনলোড হয়েছে।' : 'PNG প্রস্তুত হয়েছে। এখন কপি করা যাবে।');
      return blob;
    } catch (e) {
      setNotice(e.message || 'PNG তৈরি করা যায়নি।');
      return null;
    } finally {
      setBusy(false);
    }
  }, [article?.slug]);

  const regenerate = async () => {
    setBusy(true);
    setNotice('');
    const latest = await fetchArticle();
    if (!latest) { setBusy(false); return; }
    try {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const blob = await renderClippingPng(sheetRef.current);
      setPngBlob(blob);
      downloadBlob(blob, `khela-tv-epaper-${latest.slug || 'news'}.png`);
      setNotice('সর্বশেষ সংবাদ দিয়ে নতুন PNG তৈরি হয়েছে।');
    } catch (e) {
      setNotice(e.message || 'নতুন PNG তৈরি করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const copyImage = async () => {
    if (!pngBlob) {
      const blob = await makePng(false);
      if (!blob) return;
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
        setNotice('এই ব্রাউজারে সরাসরি ছবি কপি সমর্থিত নয়। PNG ডাউনলোড করে ব্যবহার করুন।');
        return;
      }
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setNotice('সম্পূর্ণ PNG ছবিটি ক্লিপবোর্ডে কপি হয়েছে।');
      } catch {
        setNotice('ক্লিপবোর্ড অনুমতি পাওয়া যায়নি। PNG ডাউনলোড করে ব্যবহার করুন।');
      }
      return;
    }
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
      setNotice('এই ব্রাউজারে সরাসরি ছবি কপি সমর্থিত নয়। PNG ডাউনলোড করে ব্যবহার করুন।');
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      setNotice('সম্পূর্ণ PNG ছবিটি ক্লিপবোর্ডে কপি হয়েছে।');
    } catch {
      setNotice('ক্লিপবোর্ড অনুমতি পাওয়া যায়নি। PNG ডাউনলোড করে ব্যবহার করুন।');
    }
  };

  if (notFound) return <NotFound />;
  if (error && !article) return <p className="py-20 text-center text-red-600">{error}</p>;
  if (!article) return <div className="max-w-4xl mx-auto p-8 space-y-4"><div className="skeleton h-16" /><div className="skeleton h-72" /><div className="skeleton h-8" /><div className="skeleton h-4" /></div>;

  const author = [article.author?.firstName, article.author?.lastName].filter(Boolean).join(' ') || article.authorName || 'খেলা টিভি নিউজ ডেস্ক';
  const designation = article.authorDesignation || article.author?.designation || '';
  const image = article.media?.type === 'image' && article.media.url ? asset(article.media.url) : '';
  const published = fmtShort(article.publishedAt);
  const siteSettings = settings?.site || settings || {};
  const publicationName = siteSettings.siteName || 'খেলা টিভি';
  const publicationTagline = siteSettings.tagline || 'সত্যের সঙ্গে, খেলার পাশে';
  const publicationLogo = siteSettings.logoUrl ? asset(siteSettings.logoUrl) : '/logo.png';
  const epaperContent = normalizeEpaperContent(article.content || '');

  return (
    <main className="epaper-generator mx-auto my-5 px-3 sm:px-5">
      <div className="epaper-toolbar no-print">
        <Link to={`/news/${encodeURIComponent(article.slug)}`} className="btn-ghost"><i className="fa-solid fa-arrow-left" /> সংবাদে ফিরে যান</Link>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => makePng(true)} disabled={busy} className="btn-primary"><i className="fa-solid fa-download" /> {busy ? 'তৈরি হচ্ছে…' : 'PNG ডাউনলোড'}</button>
          <button type="button" onClick={copyImage} disabled={busy} className="btn-ghost"><i className="fa-regular fa-copy" /> ছবি কপি</button>
          <button type="button" onClick={regenerate} disabled={busy} className="btn-ghost"><i className="fa-solid fa-rotate" /> রিজেনারেট</button>
        </div>
      </div>
      {notice && <p className="epaper-notice no-print" role="status">{notice}</p>}
      <section className="epaper-preview-wrap" aria-label="সংবাদপত্রের ক্লিপিং প্রিভিউ">
        <div className="epaper-preview-stage" ref={stageRef} style={{ height: sheetHeight ? `${sheetHeight * scale}px` : 'auto' }}>
          <article className="epaper-sheet" ref={sheetRef} style={{ transform: `scale(${scale})` }}>
            <header className="epaper-masthead">
              <img src={publicationLogo} alt={`${publicationName} লোগো`} className="epaper-logo" crossOrigin="anonymous" />
              <div className="epaper-masthead-copy">
                <div className="epaper-publication-name">{publicationName}</div>
                <div className="epaper-publication-tagline">{publicationTagline}</div>
              </div>
            </header>
            <div className="epaper-divider" />
            {image && <figure className="epaper-photo"><img src={image} alt={article.media?.caption || article.title} crossOrigin="anonymous" />{article.media?.caption && <figcaption>{article.media.caption}</figcaption>}</figure>}
            <h1 className="epaper-headline">{article.title}</h1>
            {article.subtitle && <p className="epaper-subtitle">{article.subtitle}</p>}
            <div className="epaper-byline">
              <span>প্রতিবেদন: {author}{designation ? `, ${designation}` : ''}</span>
              <span>{published}</span>
            </div>
            <div className="epaper-body ql-snow">
              <div className="ql-editor article-body newspaper-body" dangerouslySetInnerHTML={{ __html: epaperContent }} />
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
