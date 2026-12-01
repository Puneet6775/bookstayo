import {useEffect,useMemo,useState} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {Images,X,ChevronLeft,ChevronRight} from 'lucide-react';
import {Photo} from './Photo';
import type {Property} from './data';

export function PropertyGallery({property:p}:{property:Property}) {
 const reduce=useReducedMotion();
 const [open,setOpen]=useState(false),[category,setCategory]=useState('All photos'),[index,setIndex]=useState(0);
 const groups=(p.galleryCategories||[]).filter(g=>g.images?.length);
 const photos=useMemo(()=>[...new Set([p.image,...p.gallery,...groups.flatMap(g=>g.images)].filter(Boolean))],[p.image,p.gallery,p.galleryCategories]);
 const selected=category==='All photos'?photos:groups.find(g=>g.name===category)?.images||photos;
 const current=selected[index%selected.length];
 const move=(step:number)=>setIndex(i=>(i+step+selected.length)%selected.length);
 useEffect(()=>{
  if(!open)return;
  const listener=(event:KeyboardEvent)=>{if(event.key==='ArrowRight'){event.preventDefault();setIndex(i=>(i+1)%selected.length);}if(event.key==='ArrowLeft'){event.preventDefault();setIndex(i=>(i-1+selected.length)%selected.length);}};
  window.addEventListener('keydown',listener);return()=>window.removeEventListener('keydown',listener);
 },[open,selected.length]);
 return <><div className="gallery property-gallery">
  {photos.slice(0,3).map((src,i)=><button type="button" className="gallery-image-button" key={src} onClick={()=>{setCategory('All photos');setIndex(i);setOpen(true);}} aria-label={`View ${p.name} photograph ${i+1}`}><Photo src={src} alt={`${p.name} — property photograph ${i+1}`}/></button>)}
  <button className="gallery-open" onClick={()=>{setIndex(0);setCategory('All photos');setOpen(true);}}><Images size={17}/> View all {photos.length} photos</button>
 </div>
 <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="overlay"/><Dialog.Content className="property-lightbox">
  <div className="lightbox-heading"><div><Dialog.Title>{p.name}</Dialog.Title><Dialog.Description>Explore the property, its rooms and surroundings.</Dialog.Description></div><Dialog.Close className="lightbox-close" aria-label="Close gallery"><X/></Dialog.Close></div>
  <div className="gallery-categories" aria-label="Photo categories">{['All photos',...groups.map(g=>g.name)].map(name=><button key={name} aria-pressed={category===name} onClick={()=>{setCategory(name);setIndex(0);}}>{name}</button>)}</div>
  <div className="lightbox-stage"><AnimatePresence mode="wait" initial={false}><motion.img key={current} src={current} alt={`${p.name} — ${category}, photograph ${index+1}`} initial={reduce?false:{opacity:0,scale:1.03}} animate={{opacity:1,scale:1}} exit={{opacity:0}} transition={{duration:reduce?0:.2}}/></AnimatePresence>
   <button className="lightbox-prev" onClick={()=>move(-1)} aria-label="Previous hotel photo"><ChevronLeft/></button><button className="lightbox-next" onClick={()=>move(1)} aria-label="Next hotel photo"><ChevronRight/></button>
  </div><p className="lightbox-count" aria-live="polite">{index+1} / {selected.length} · {category}</p>
  <div className="lightbox-thumbnails">{selected.map((src,i)=><button key={`${src}-${i}`} aria-label={`Show photograph ${i+1}`} aria-pressed={index===i} onClick={()=>setIndex(i)}><Photo src={src} alt="" loading="lazy"/></button>)}</div>
 </Dialog.Content></Dialog.Portal></Dialog.Root></>;
}
