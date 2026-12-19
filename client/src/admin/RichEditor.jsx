import {useMemo,useRef} from 'react';
import ReactQuill,{Quill} from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import {uploadFile} from './uploadFile.js';
import {asset,errMsg} from '../services/api.js';
import {useToast} from '../components/Toast.jsx';
const BlockEmbed=Quill.import('blots/block/embed');
const Font=Quill.import('formats/font');Font.whitelist=['serif','sans','kalpurush','noto'];Quill.register(Font,true);\nconst SizeStyle=Quill.import('attributors/style/size');SizeStyle.whitelist=['12px','14px','16px','18px','20px','22px','24px','28px','32px','36px'];Quill.register(SizeStyle,true);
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
 const insertImage=async file=>{const q=ref.current.getEditor(),pos=q.getSelection(true)?.index??q.getLength();try{const r=await uploadFile(file);q.insertEmbed(pos,'image',asset(r.url),'user');q.setSelection(pos+1);}catch(e){toast.error(errMsg(e));}};
 const insertColumns=async files=>{const q=ref.current.getEditor(),pos=q.getSelection(true)?.index??q.getLength();if(files.length<2)return toast.error('কমপক্ষে ২টি ছবি নির্বাচন করুন');try{const urls=await Promise.all(files.slice(0,3).map(async file=>asset((await uploadFile(file)).url)));q.insertEmbed(pos,'imageColumns',urls,'user');q.setSelection(pos+1);}catch(e){toast.error(errMsg(e));}};
 const insertEmbed=()=>{const raw=prompt('YouTube / Facebook Embed URL অথবা iframe code পেস্ট করুন');if(!raw)return;const src=getEmbedUrl(raw);if(!src)return toast.error('শুধু YouTube অথবা Facebook-এর বৈধ Embed URL / iframe ব্যবহার করুন');const q=ref.current.getEditor(),pos=q.getSelection(true)?.index??q.getLength();q.insertEmbed(pos,'embedFrame',src,'user');q.setSelection(pos+1);};
 const modules=useMemo(()=>({toolbar:{container:[
  [{header:[2,3,4,false]},{size:SizeStyle.whitelist}],[{font:['serif','sans','kalpurush','noto']}],
  ['bold','italic','underline','strike'],[{color:[]},{background:[]}],[{align:[]}],[{list:'ordered'},{list:'bullet'}],
  ['blockquote','link','image','video','columns','embed','imageSize','divider'],['clean']],
  handlers:{
   image(){const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=()=>i.files[0]&&insertImage(i.files[0]);i.click();},
   video:insertEmbed,
   columns(){const i=document.createElement('input');i.type='file';i.accept='image/*';i.multiple=true;i.onchange=()=>i.files?.length&&insertColumns(Array.from(i.files));i.click();},
   embed:insertEmbed,
   imageSize(){
    const q=ref.current.getEditor(),range=q.getSelection(true);if(!range)return toast.error('আগে একটি ছবি নির্বাচন করুন');
    const [blot]=q.getLeaf(range.index);const node=blot?.domNode?.tagName==='IMG'?blot.domNode:blot?.domNode?.querySelector?.('img');
    if(!node)return toast.error('ছবিটি নির্বাচন করে আবার চেষ্টা করুন');
    const current=Math.round((node.getBoundingClientRect().width/(node.parentElement?.getBoundingClientRect().width||node.getBoundingClientRect().width))*100);
    const answer=prompt('ছবির প্রস্থ কত শতাংশ হবে? (২৫, ৫০, ৭৫ অথবা ১০০)',String(Math.min(100,Math.max(10,current))));
    if(answer===null)return;const width=Number(String(answer).replace('%','').trim());
    if(!Number.isFinite(width)||width<10||width>100)return toast.error('১০ থেকে ১০০-এর মধ্যে শতাংশ দিন');
    node.setAttribute('width',width+'%');node.style.width=width+'%';node.style.maxWidth='100%';node.style.height='auto';q.update('user');
   },
   divider(){const q=ref.current.getEditor();q.insertEmbed(q.getSelection(true)?.index??q.getLength(),'divider',true,'user');},
  }}}),[]); // eslint-disable-line
 return <div className="editor-wrap bg-white dark:bg-night rounded-lg">
  <style>{`.ql-divider::after{content:'—';font-weight:700}.ql-toolbar button.ql-columns::after{content:'▥';font-size:17px}.ql-toolbar button.ql-embed::after{content:'▶';font-size:13px}.ql-toolbar button.ql-imageSize::after{content:'ছবির মাপ';font-size:10px;font-weight:700}.ql-picker.ql-size .ql-picker-label[data-value="12px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="12px"]::before{content:'12px'}.ql-picker.ql-size .ql-picker-label[data-value="14px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="14px"]::before{content:'14px'}.ql-picker.ql-size .ql-picker-label[data-value="16px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="16px"]::before{content:'16px'}.ql-picker.ql-size .ql-picker-label[data-value="18px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="18px"]::before{content:'18px'}.ql-picker.ql-size .ql-picker-label[data-value="20px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="20px"]::before{content:'20px'}.ql-picker.ql-size .ql-picker-label[data-value="22px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="22px"]::before{content:'22px'}.ql-picker.ql-size .ql-picker-label[data-value="24px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="24px"]::before{content:'24px'}.ql-picker.ql-size .ql-picker-label[data-value="28px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="28px"]::before{content:'28px'}.ql-picker.ql-size .ql-picker-label[data-value="32px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="32px"]::before{content:'32px'}.ql-picker.ql-size .ql-picker-label[data-value="36px"]::before,.ql-picker.ql-size .ql-picker-item[data-value="36px"]::before{content:'36px'}.ql-toolbar button.ql-imageSize{width:58px!important}.ql-font-kalpurush{font-family:'Kalpurush','Noto Serif Bengali',serif}.ql-font-noto{font-family:'Noto Serif Bengali',serif}.ql-font-serif{font-family:Georgia,serif}.ql-font-sans{font-family:Arial,sans-serif}.ql-picker.ql-font .ql-picker-label[data-value="kalpurush"]::before,.ql-picker.ql-font .ql-picker-item[data-value="kalpurush"]::before{content:'Kalpurush'}.ql-picker.ql-font .ql-picker-label[data-value="noto"]::before,.ql-picker.ql-font .ql-picker-item[data-value="noto"]::before{content:'Noto Bengali'}`}</style>
  <ReactQuill ref={ref} theme="snow" value={value} onChange={onChange} modules={modules} formats={['header','size','font','bold','italic','underline','strike','color','background','align','list','bullet','blockquote','link','image','video','divider','imageColumns','embedFrame']} placeholder="বিস্তারিত লিখুন…"/>
  <p className="meta px-3 pb-2">ছবি কলাম: একসঙ্গে ২–৩টি ছবি নির্বাচন করুন। Embed: YouTube অথবা Facebook-এর iframe code / embed URL দিন।</p>
 </div>;
}
