import { useEffect, useMemo, useRef } from 'react';
import ReactQuill, { Quill } from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import { uploadFile } from './uploadFile.js';
import { asset, errMsg } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';

const BlockEmbed = Quill.import('blots/block/embed');
if (!Quill.imports['formats/divider']) {
  class Divider extends BlockEmbed {}
  Divider.blotName = 'divider'; Divider.tagName = 'hr';
  Quill.register(Divider);
}
const ytId = (u) => (u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/) || [])[1];

export default function RichEditor({ value, onChange }) {
  const ref = useRef();
  const toast = useToast();
  const insertImage = async (file) => {
    const q = ref.current.getEditor();
    const pos = q.getSelection(true)?.index ?? q.getLength();
    try { const r = await uploadFile(file); q.insertEmbed(pos, 'image', asset(r.url), 'user'); q.setSelection(pos + 1); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const modules = useMemo(() => ({
    toolbar: {
      container: [
        [{ header: [2, 3, 4, false] }, { size: ['small', false, 'large', 'huge'] }],
        ['bold', 'italic', 'underline', 'strike'], [{ color: [] }, { background: [] }], [{ align: [] }],
        [{ list: 'ordered' }, { list: 'bullet' }], ['blockquote', 'link', 'image', 'video', 'divider'], ['clean'],
      ],
      handlers: {
        image() { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => i.files[0] && insertImage(i.files[0]); i.click(); },
        video() {
          const id = ytId(prompt('YouTube ভিডিওর লিংক দিন') || '');
          if (!id) return toast.error('বৈধ YouTube লিংক দিন');
          const q = ref.current.getEditor();
          q.insertEmbed(q.getSelection(true)?.index ?? q.getLength(), 'video', `https://www.youtube.com/embed/${id}`, 'user');
        },
        divider() { const q = ref.current.getEditor(); q.insertEmbed(q.getSelection(true)?.index ?? q.getLength(), 'divider', true, 'user'); },
      },
    },
  }), []); // eslint-disable-line

  // Normalize pasted news text: keep blank-line paragraph breaks, remove
  // clipboard NBSP/zero-width characters, and avoid Quill creating extra blocks.
  useEffect(() => {
    const root = ref.current?.getEditor().root;
    if (!root) return;
    const onPaste = (e) => {
      const image = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
      if (image) { e.preventDefault(); e.stopPropagation(); insertImage(image); return; }

      const raw = e.clipboardData?.getData('text/plain');
      if (!raw) return;
      e.preventDefault();
      e.stopPropagation();

      const text = raw
        .replace(/\r\n?/g, '\n')
        .replace(/[\u00a0\u2007\u202f]/g, ' ')
        .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
        .split(/\n[\\t ]*\n+/)
        .map((paragraph) => paragraph.replace(/\n+/g, ' ').replace(/[\\t ]+/g, ' ').trim())
        .filter(Boolean)
        .join('\n\n');

      const q = ref.current.getEditor();
      const range = q.getSelection(true) || { index: Math.max(0, q.getLength() - 1), length: 0 };
      if (!text) return;
      if (range.length) q.deleteText(range.index, range.length, 'user');
      q.insertText(range.index, text, 'user');
      q.setSelection(range.index + text.length, 0, 'silent');
    };
    root.addEventListener('paste', onPaste, true);
    return () => root.removeEventListener('paste', onPaste, true);
  }, []); // eslint-disable-line

  return (
    <div className="editor-wrap bg-white dark:bg-night rounded-lg">
      <style>{`.ql-divider::after{content:'—';font-weight:700}`}</style>
      <ReactQuill ref={ref} theme="snow" value={value} onChange={onChange} modules={modules} placeholder="বিস্তারিত লিখুন…" />
    </div>
  );
}
