import { useCallback, useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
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
      if (/url\s*\(/i.test(value)) {
        const safeValue = value.replace(/url\(\s*(['"]?)(?!data:|#)[^)]+\)/gi, 'none');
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

async function renderClippingCanvas(node) {
  if (!node) throw new Error('নিউজ ক্লিপিং প্রস্তুত নয়।');
  if (document.fonts?.ready) await document.fonts.ready;
  await waitForImages(node);

  const height = getClippingHeight(node);
  if (!height) throw new Error('নিউজ ক্লিপিংয়ের উচ্চতা নির্ধারণ করা যায়নি।');

  // Build a fully self-contained export copy. html2canvas paints the DOM directly,
  // avoiding SVG foreignObject rasterization, which was causing canvas taint.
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
  clone.style.position = 'relative';
  clone.style.top = '0';
  clone.style.left = '0';
  clone.style.boxShadow = 'none';
  clone.style.boxSizing = 'border-box';

  await inlineImages(node, clone);
  await waitForImages(clone);

  const fontCss = await loadFontCss();
  if (fontCss) {
    const fontStyle = document.createElement('style');
    fontStyle.textContent = fontCss;
    clone.prepend(fontStyle);
  }

  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:0;top:0;width:${EXPORT_WIDTH}px;height:${height}px;overflow:hidden;z-index:-1;pointer-events:none;background:#fff;`;
  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    const outputScale = Math.min(
      EXPORT_SCALE,
      32767 / height,
      Math.sqrt(268000000 / (EXPORT_WIDTH * height)),
    );
    const canvas = await html2canvas(clone, {
      backgroundColor: '#ffffff',
      scale: outputScale,
      useCORS: true,
      allowTaint: false,
      logging: false,
      width: EXPORT_WIDTH,
      height,
      windowWidth: EXPORT_WIDTH,
      windowHeight: height,
      scrollX: 0,
      scrollY: 0,
      onclone: (clonedDocument) => {
        clonedDocument.body.style.margin = '0';
        const exportNode = clonedDocument.querySelector('.epaper-sheet');
        if (exportNode) {
          exportNode.style.setProperty('position', 'relative', 'important');
          exportNode.style.setProperty('top', '0', 'important');
          exportNode.style.setProperty('left', '0', 'important');
          exportNode.style.setProperty('margin', '0', 'important');
          exportNode.style.setProperty('transform', 'none', 'important');
          exportNode.style.setProperty('width', `${EXPORT_WIDTH}px`, 'important');
          exportNode.style.setProperty('min-width', `${EXPORT_WIDTH}px`, 'important');
          exportNode.style.setProperty('max-width', `${EXPORT_WIDTH}px`, 'important');
          exportNode.style.setProperty('height', `${height}px`, 'important');
          exportNode.style.setProperty('box-shadow', 'none', 'important');
        }
      },
    });
    return canvas;
  } finally {
    host.remove();
  }
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error('ছবি তৈরি করা যায়নি।')),
      type,
      quality,
    );
  });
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
  const exportCanvasRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(0);

  const fetchArticle = useCallback(async () => {
    setError('');
    exportCanvasRef.current = null;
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

  const makeJpg = useCallback(async () => {
    setBusy(true);
    setNotice('');
    try {
      const canvas = await renderClippingCanvas(sheetRef.current);
      exportCanvasRef.current = canvas;
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.94);
      downloadBlob(blob, `khela-tv-epaper-${article?.slug || 'news'}.jpg`);
      setNotice('উচ্চ রেজল্যুশনের JPG তৈরি ও ডাউনলোড হয়েছে।');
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
      const canvas = await renderClippingCanvas(sheetRef.current);
      exportCanvasRef.current = canvas;
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.94);
      downloadBlob(blob, `khela-tv-epaper-${latest.slug || 'news'}.jpg`);
      setNotice('সর্বশেষ সংবাদ দিয়ে নতুন JPG তৈরি হয়েছে।');
    } catch (e) {
      setNotice(e.message || 'নতুন PNG তৈরি করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const copyImage = async () => {
    setBusy(true);
    setNotice('');
    try {
      let canvas = exportCanvasRef.current;
      if (!canvas) {
        canvas = await renderClippingCanvas(sheetRef.current);
        exportCanvasRef.current = canvas;
      }
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
        setNotice('এই ব্রাউজারে সরাসরি ছবি কপি সমর্থিত নয়। JPG ডাউনলোড করে ব্যবহার করুন।');
        return;
      }
      // Chromium clipboard support is most consistent with image/png.
      const blob = await canvasToBlob(canvas, 'image/png');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setNotice('ছবিটি ক্লিপবোর্ডে কপি হয়েছে।');
    } catch (e) {
      setNotice(e.message || 'ছবি কপি করা যায়নি।');
    } finally {
      setBusy(false);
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
  const publicationLogo = siteSettings.logoUrl ? asset(siteSettings.logoUrl) : '/logo.png';
  const epaperContent = normalizeEpaperContent(article.content || '');

  return (
    <main className="epaper-generator mx-auto my-5 px-3 sm:px-5">
      <div className="epaper-toolbar no-print">
        <Link to={`/news/${encodeURIComponent(article.slug)}`} className="btn-ghost"><i className="fa-solid fa-arrow-left" /> সংবাদে ফিরে যান</Link>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={makeJpg} disabled={busy} className="btn-primary"><i className="fa-solid fa-download" /> {busy ? 'তৈরি হচ্ছে…' : 'JPG ডাউনলোড'}</button>
          <button type="button" onClick={copyImage} disabled={busy} className="btn-ghost"><i className="fa-regular fa-copy" /> ছবি কপি</button>
          <button type="button" onClick={regenerate} disabled={busy} className="btn-ghost"><i className="fa-solid fa-rotate" /> রিজেনারেট</button>
        </div>
      </div>
      {notice && <p className="epaper-notice no-print" role="status">{notice}</p>}
      <section className="epaper-preview-wrap" aria-label="সংবাদপত্রের ক্লিপিং প্রিভিউ">
        <div className="epaper-preview-stage" ref={stageRef} style={{ height: sheetHeight ? `${sheetHeight * scale}px` : 'auto' }}>
          <article className="epaper-sheet" ref={sheetRef} style={{ transform: `scale(${scale})` }}>
            <header className="epaper-masthead">
              <img src={publicationLogo} alt="খেলা টিভি লোগো" className="epaper-logo" crossOrigin="anonymous" />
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
