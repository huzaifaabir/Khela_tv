import {useEffect,useMemo,useRef,useState} from 'react';
import ReactQuill,{Quill} from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import {uploadFile} from './uploadFile.js';
import {asset,errMsg} from '../services/api.js';
import {useToast} from '../components/Toast.jsx';
const BlockEmbed=Quill.import('blots/block/embed');
const Font=Quill.import('formats/font');Font.whitelist=['serif','sans','kalpurush','noto'];Quill.register(Font,true);
const SizeStyle=Quill.import('attributors/style/size');SizeStyle.whitelist=['12px','14px','16px','18px','20px','22px','24px','28px','32px','36px'];Quill.register(SizeStyle,true);
if(!Quill.imports['formats/divider']){class Divider extends BlockEmbed{}Divider.blotName='divider';Divider.tagName='hr';Quill.register(Divider);}
if(!Quill.imports['formats/imageColumns']){
 class ImageColumns extends BlockEmbed{
  static create(urls=[]){const node=super.create();(Array.isArray(urls)?urls.slice(0,3):[]).forEach(url=>{const img=document.createElement('img');img.setAttribute('src',url);img.setAttribute('alt','সংবাদ ছবি');img.setAttribute('loading','lazy');node.appendChild(img);});return node;}
  static value(node){return Array.from(node.querySelectorAll('img')).map(img=>img.getAttribute('src')).filter(Boolean);}
 }
 ImageColumns.blotName='imageColumns';ImageColumns.tagName='div';ImageColumns.className='ql-image-columns';Quill.register(ImageColumns);
}
if(!Quill.imports['formats/embedFrame']){
 class EmbedFrame extends BlockEmbed{
  static create(src){const node=super.create();node.setAttribute('src',src);node.setAttribute('title','সংবাদ ভিডিও');node.setAttribute('loading','lazy');node.setAttribute('allowfullscreen','true');node.setAttribute('referrerpolicy','strict-origin-when-cross-origin');node.setAttribute('allow','autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share');return node;}
  static value(node){return node.getAttribute('src');}
 }
 EmbedFrame.blotName='embedFrame';EmbedFrame.tagName='iframe';EmbedFrame.className='ql-embed-frame';Quill.register(EmbedFrame);
}
function getEmbedUrl(input){
 const raw=String(input||'').trim(),src=raw.match(/<iframe[^>]*src=["']([^"']+)["']/i)?.[1]||raw;
 let url;try{url=new URL(src);}catch{return '';}if(url.protocol!=='https:')return '';
 const host=url.hostname.toLowerCase();
 if(['youtu.be','www.youtube.com','youtube.com','www.youtube-nocookie.com'].includes(host)){
  const id=host==='youtu.be'?url.pathname.slice(1).split('/')[0]:url.searchParams.get('v')||url.pathname.match(/\/(?:embed|shorts)\/([\w-]{11})/)?.[1];
  return id&&/^[\w-]{11}$/.test(id)?`https://www.youtube-nocookie.com/embed/${id}`:'';
 }
 if(['www.facebook.com','web.facebook.com'].includes(host)&&/^\/plugins\/(?:video|post)\.php$/.test(url.pathname))return url.toString();
 return '';
}
export default function RichEditor({value,onChange}){
 const ref=useRef(),toast=useToast();
 const [embedOpen,setEmbedOpen]=useState(false);
 const [embedValue,setEmbedValue]=useState('');
 useEffect(()=>{
  const quill=ref.current?.getEditor();if(!quill)return;
  const editor=quill.root,container=quill.container;
  container.style.position='relative';
  const overlay=document.createElement('div');
  overlay.className='image-transform-overlay';
  overlay.innerHTML=['nw','n','ne','e','se','s','sw','w'].map(dir=>'<span class="image-transform-handle '+dir+'" data-dir="'+dir+'"></span>').join('');
  overlay.hidden=true;container.appendChild(overlay);
  let selected=null,drag=null;
  const place=()=>{
   if(!selected||!selected.isConnected){overlay.hidden=true;selected=null;return;}
   const ir=selected.getBoundingClientRect(),cr=container.getBoundingClientRect();
   overlay.style.left=(ir.left-cr.left+container.scrollLeft)+'px';
   overlay.style.top=(ir.top-cr.top+container.scrollTop)+'px';
   overlay.style.width=ir.width+'px';overlay.style.height=ir.height+'px';overlay.hidden=false;
  };
  const selectImage=event=>{
   const img=event.target.closest('img');
   if(!img||!editor.contains(img)||img.closest('.ql-image-columns')){selected=null;overlay.hidden=true;return;}
   selected=img;place();
   const blot=Quill.find(img);if(blot){const index=quill.getIndex(blot);quill.setSelection(index,1,'silent');}
  };
  const begin=event=>{
   const handle=event.target.closest('.image-transform-handle');if(!handle||!selected)return;
   event.preventDefault();event.stopPropagation();
   const rect=selected.getBoundingClientRect(),dir=handle.dataset.dir;
   drag={x:event.clientX,y:event.clientY,width:rect.width,ratio:rect.width/Math.max(1,rect.height),dir};
   document.body.style.userSelect='none';
  };
  const move=event=>{
   if(!drag||!selected)return;
   const horizontal=drag.dir.includes('e')?1:drag.dir.includes('w')?-1:0;
   const vertical=drag.dir.includes('s')?1:drag.dir.includes('n')?-1:0;
   const delta=horizontal?(event.clientX-drag.x)*horizontal:(event.clientY-drag.y)*vertical*drag.ratio;
   const editorWidth=editor.clientWidth||container.clientWidth;
   const next=Math.max(40,Math.min(editorWidth,drag.width+delta));
   const percent=Math.max(5,Math.min(100,next/editorWidth*100));
   selected.style.width=percent.toFixed(2)+'%';
   selected.style.maxWidth='100%';selected.style.height='auto';
   place();
  };
  const finish=()=>{
   if(!drag)return;drag=null;document.body.style.userSelect='';
   quill.update('user');place();
  };
  const scroll=()=>{if(selected)place();};
  editor.addEventListener('click',selectImage);
  overlay.addEventListener('mousedown',begin);
  window.addEventListener('mousemove',move);window.addEventListener('mouseup',finish);
  container.addEventListener('scroll',scroll);window.addEventListener('resize',scroll);
  return ()=>{
   editor.removeEventListener('click',selectImage);overlay.removeEventListener('mousedown',begin);
   window.removeEventListener('mousemove',move);window.removeEventListener('mouseup',finish);
   container.removeEventListener('scroll',scroll);window.removeEventListener('resize',scroll);
   overlay.remove();document.body.style.userSelect='';
  };
 },[]);

 const insertImage=async file=>{const q=ref.current.getEditor(),pos=q.getSelection(true)?.index??q.getLength();try{const r=await uploadFile(file);q.insertEmbed(pos,'image',asset(r.url),'user');q.setSelection(pos+1);}catch(e){toast.error(errMsg(e));}};
 const insertColumns=async files=>{const q=ref.current.getEditor(),pos=q.getSelection(true)?.index??q.getLength();if(files.length<2)return toast.error('কমপক্ষে ২টি ছবি নির্বাচন করুন');try{const urls=await Promise.all(files.slice(0,3).map(async file=>asset((await uploadFile(file)).url)));q.insertEmbed(pos,'imageColumns',urls,'user');q.setSelection(pos+1);}catch(e){toast.error(errMsg(e));}};
 const insertEmbed=()=>{setEmbedValue('');setEmbedOpen(true);};
 const confirmEmbed=()=>{const src=getEmbedUrl(embedValue);if(!src)return toast.error('শুধু YouTube অথবা Facebook-এর বৈধ Embed URL / iframe ব্যবহার করুন');const q=ref.current.getEditor(),pos=q.getSelection(true)?.index??q.getLength();q.insertEmbed(pos,'embedFrame',src,'user');q.setSelection(pos+1);setEmbedOpen(false);setEmbedValue('');};
 const modules=useMemo(()=>({toolbar:{container:[
  [{header:[2,3,4,false]},{size:SizeStyle.whitelist}],[{font:['serif','sans','kalpurush','noto']}],
  ['bold','italic','underline','strike'],[{color:[]},{background:[]}],[{align:[]}],[{list:'ordered'},{list:'bullet'}],
  ['blockquote','link','image','video','columns','embed','divider']],
  handlers:{
   image(){const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=()=>i.files[0]&&insertImage(i.files[0]);i.click();},
   video:insertEmbed,
   columns(){const i=document.createElement('input');i.type='file';i.accept='image/*';i.multiple=true;i.onchange=()=>i.files?.length&&insertColumns(Array.from(i.files));i.click();},
   embed:insertEmbed,
   divider(){const q=ref.current.getEditor();q.insertEmbed(q.getSelection(true)?.index??q.getLength(),'divider',true,'user');},
  }}}),[]); // eslint-disable-line
 return <div className="editor-wrap bg-white dark:bg-night rounded-lg">
  <style>{`.image-transform-overlay{position:absolute;z-index:30;border:1px dashed #2563eb;box-sizing:border-box;pointer-events:none}.image-transform-overlay[hidden]{display:none}.image-transform-handle{position:absolute;width:10px;height:10px;background:#fff;border:2px solid #2563eb;border-radius:2px;pointer-events:auto;z-index:31}.image-transform-handle.nw{left:-5px;top:-5px;cursor:nwse-resize}.image-transform-handle.n{left:calc(50% - 5px);top:-5px;cursor:ns-resize}.image-transform-handle.ne{right:-5px;top:-5px;cursor:nesw-resize}.image-transform-handle.e{right:-5px;top:calc(50% - 5px);cursor:ew-resize}.image-transform-handle.se{right:-5px;bottom:-5px;cursor:nwse-resize}.image-transform-handle.s{left:calc(50% - 5px);bottom:-5px;cursor:ns-resize}.image-transform-handle.sw{left:-5px;bottom:-5px;cursor:nesw-resize}.image-transform-handle.w{left:-5px;top:calc(50% - 5px);cursor:ew-resize}.ql-divider::after{content:'—';font-weight:700}.ql-toolbar button.ql-columns::after{content:'▥';font-size:17px}.ql-toolbar button.ql-embed::after{content:'▶';font-size:13px}.ql-picker.ql-size .ql-picker-label[data-value="12px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="12px"]::before{content:'12px'}.ql-picker.ql-size .ql-picker-label[data-value="14px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="14px"]::before{content:'14px'}.ql-picker.ql-size .ql-picker-label[data-value="16px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="16px"]::before{content:'16px'}.ql-picker.ql-size .ql-picker-label[data-value="18px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="18px"]::before{content:'18px'}.ql-picker.ql-size .ql-picker-label[data-value="20px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="20px"]::before{content:'20px'}.ql-picker.ql-size .ql-picker-label[data-value="22px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="22px"]::before{content:'22px'}.ql-picker.ql-size .ql-picker-label[data-value="24px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="24px"]::before{content:'24px'}.ql-picker.ql-size .ql-picker-label[data-value="28px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="28px"]::before{content:'28px'}.ql-picker.ql-size .ql-picker-label[data-value="32px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="32px"]::before{content:'32px'}.ql-picker.ql-size .ql-picker-label[data-value="36px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="36px"]::before{content:'36px'}.ql-font-kalpurush{font-family:'Kalpurush','Noto Serif Bengali',serif}.ql-font-noto{font-family:'Noto Serif Bengali',serif}.ql-font-serif{font-family:Georgia,serif}.ql-font-sans{font-family:Arial,sans-serif}.ql-picker.ql-font .ql-picker-label[data-value="kalpurush"]::before,.ql-picker.ql-font .ql-picker-item[data-value="kalpurush"]::before{content:'Kalpurush'}.ql-picker.ql-font .ql-picker-label[data-value="noto"]::before,.ql-picker.ql-font .ql-picker-item[data-value="noto"]::before{content:'Noto Bengali'}`}</style>
  <ReactQuill ref={ref} theme="snow" value={value} onChange={onChange} modules={modules} formats={['header','size','font','bold','italic','underline','strike','color','background','align','list','bullet','blockquote','link','image','video','divider','imageColumns','embedFrame']} placeholder="বিস্তারিত লিখুন…"/>
  <p className="meta px-3 pb-2">ছবির ওপর ক্লিক করে চারপাশের হ্যান্ডেল টেনে আকার পরিবর্তন করুন। ছবির অ্যালাইনমেন্টের জন্য টুলবারের Align থেকে বাম, মাঝখান বা ডান নির্বাচন করুন। ছবি কলাম: একসঙ্গে ২–৩টি ছবি নির্বাচন করুন। Embed: YouTube অথবা Facebook-এর iframe code / embed URL দিন।</p>
  {embedOpen&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4" onMouseDown={e=>e.target===e.currentTarget&&setEmbedOpen(false)}><div role="dialog" aria-modal="true" aria-labelledby="embed-modal-title" className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-night-line bg-white dark:bg-night p-5 shadow-2xl"><div className="flex items-start justify-between gap-3 mb-4"><div><h3 id="embed-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">ভিডিও Embed যুক্ত করুন</h3><p className="text-sm text-slate-500 mt-1">YouTube বা Facebook-এর Embed URL অথবা iframe code পেস্ট করুন।</p></div><button type="button" onClick={()=>setEmbedOpen(false)} className="rounded-lg px-2 py-1 text-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-night-line" aria-label="বন্ধ করুন">×</button></div><label className="block text-sm font-semibold mb-2" htmlFor="news-embed-code">Embed URL / iframe code</label><textarea id="news-embed-code" autoFocus rows={4} value={embedValue} onChange={e=>setEmbedValue(e.target.value)} placeholder="https://www.youtube.com/watch?v=... অথবা iframe code পেস্ট করুন" className="input w-full min-h-28 resize-y"/><p className="text-xs text-slate-500 mt-2">নিরাপত্তার জন্য শুধু বৈধ YouTube ও Facebook embed গ্রহণ করা হবে।</p><div className="flex justify-end gap-2 mt-5"><button type="button" onClick={()=>setEmbedOpen(false)} className="btn-ghost">বাতিল</button><button type="button" onClick={confirmEmbed} className="btn-primary">Embed যুক্ত করুন</button></div></div></div>}
 </div>;
}
