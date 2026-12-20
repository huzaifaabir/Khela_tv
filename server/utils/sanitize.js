import sanitizeHtml from 'sanitize-html';
const color = [/^#[0-9a-f]{3,8}$/i, /^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/i];
export const cleanHtml = (html = '') =>
  sanitizeHtml(String(html)
    // Editors and rich-text paste sources may encode ordinary spaces as NBSP.
    // Normalize them so browsers can wrap Bangla news text naturally.
    .replace(/&nbsp;|&#160;|&#x0*a0;|\u00a0/gi, ' '), {
    allowedTags: ['p','div','br','strong','b','em','i','u','s','h2','h3','h4','blockquote','ul','ol','li','a','img','hr','span','iframe','pre','code'],
    allowedAttributes: {
      '*': ['class'], a: ['href', 'target', 'rel'], img: ['src', 'alt', 'loading', 'style', 'width'],
      iframe: ['src', 'width', 'height', 'allowfullscreen', 'frameborder', 'allow', 'loading', 'title', 'referrerpolicy'],
      span: ['style'], p: ['style'], div: ['class'],
    },
    allowedStyles: { '*': { color, 'background-color': color, 'font-size': [/^(?:12|14|16|18|20|22|24|28|32|36)px$/] }, p: { 'text-align': [/^(?:left|center|right|justify)$/] }, div: { 'text-align': [/^(?:left|center|right|justify)$/] }, img: { width: [/^(?:[1-9]\d?|100)%$/], height: [/^auto$/], 'max-width': [/^100%$/] } },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedIframeHostnames: ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'www.facebook.com', 'web.facebook.com'],
    transformTags: { a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer nofollow', target: '_blank' }) },
  });
export const plain = (s = '', max = 300) => sanitizeHtml(String(s), { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, ' ').trim().slice(0, max);
