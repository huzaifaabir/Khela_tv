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

  // Paste an image straight into the article body -> uploaded (not base64)
  useEffect(() => {
    const root = ref.current?.getEditor().root;
    if (!root) return;
    const onPaste = (e) => {
      const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
      if (f) { e.preventDefault(); e.stopPropagation(); insertImage(f); }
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
