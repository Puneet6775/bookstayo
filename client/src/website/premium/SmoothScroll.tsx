import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useLocation} from 'react-router-dom';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

/** One scroll controller for the public site; dialogs and touch keep native scrolling. */
export function SmoothScroll({disabled}:{disabled:boolean}){
 const engine=useRef<Lenis|null>(null),location=useLocation();
 const [finePointer,setFinePointer]=useState(false);
 useEffect(()=>{
  const media=window.matchMedia('(pointer: fine) and (min-width: 701px)');const sync=()=>setFinePointer(media.matches);sync();
  media.addEventListener('change',sync);return()=>media.removeEventListener('change',sync);
 },[]);
 useEffect(()=>{
  if(disabled||!finePointer)return;
  const lenis=new Lenis({autoRaf:true,lerp:.12,smoothWheel:true,syncTouch:false,anchors:false,stopInertiaOnNavigate:true,
   prevent:node=>!!node.closest?.('[role="dialog"],[role="listbox"],textarea,select,.hotel-amenity-options,.lightbox-thumbnails,[data-lenis-prevent]')});
  engine.current=lenis;
  const onAnchor=(event:MouseEvent)=>{
   if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const node=event.target instanceof Element?event.target.closest('a[href]'):null;
   if(!(node instanceof HTMLAnchorElement)||node.target==='_blank'||node.hasAttribute('download'))return;
   let url:URL;try{url=new URL(node.href);}catch{return;}
   if(url.host!==window.location.host||url.pathname!==window.location.pathname||!url.hash)return;
   let id:string;try{id=decodeURIComponent(url.hash.slice(1));}catch{return;}
   const target=document.getElementById(id);if(!target)return;
   lenis.scrollTo(target,{offset:-145});
  };
  document.addEventListener('click',onAnchor);
  const syncLock=()=>{if(document.body.hasAttribute('data-scroll-locked')||document.body.style.overflow==='hidden')lenis.stop();else lenis.start();};
  syncLock();const locks=new MutationObserver(syncLock);locks.observe(document.body,{attributes:true,attributeFilter:['style','data-scroll-locked']});
  return()=>{locks.disconnect();document.removeEventListener('click',onAnchor);engine.current=null;lenis.destroy();};
 },[disabled,finePointer]);
 useLayoutEffect(()=>{
  // Reset momentum as well as the native position when changing pages.
  if(engine.current)engine.current.scrollTo(0,{immediate:true,force:true});
  else window.scrollTo({top:0,left:0,behavior:'instant'});
 },[location.pathname]);
 useEffect(()=>{
  if(!location.hash)return;
  let id:string;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
  const frame=requestAnimationFrame(()=>{const target=document.getElementById(id);if(!target)return;if(engine.current)engine.current.scrollTo(target,{offset:-145,immediate:disabled});else target.scrollIntoView({behavior:disabled?'instant':'smooth'});});
  return()=>cancelAnimationFrame(frame);
 },[location.pathname,location.hash,disabled]);
 return null;
}
