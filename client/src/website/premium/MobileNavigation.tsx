import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react';
import {NavLink,useLocation,useNavigate} from 'react-router-dom';
import {motion,AnimatePresence,useMotionValue,useSpring,useTransform} from 'motion/react';
import {House,Search,Heart,Ticket,UserRound,BedDouble} from 'lucide-react';
import {accountModal,guestSession,openAccount,subscribeAccount} from '../accountSession';

const items=[{to:'/',label:'Home',icon:House},{to:'/stays',label:'Explore',icon:Search},{to:'/saved',label:'Saved',icon:Heart}];
const icons=[House,Search,Heart,Ticket,UserRound];
function subscribeMotionPreference(listener:()=>void){const media=window.matchMedia('(prefers-reduced-motion: reduce)');media.addEventListener('change',listener);return()=>media.removeEventListener('change',listener);}
const motionPreference=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const tabCenter=(index:number,width:number)=>8+(width-16)/5*(index+.5);
function barPath(index:number,width:number){
 const center=tabCenter(index,width),left=Math.max(14,center-36),right=Math.min(width-14,center+36),lh=center-left,rh=right-center;
 return `M14 10 H${left} C${left+lh*.35} 10 ${center-lh*.9} 42 ${center} 42 C${center+rh*.9} 42 ${right-rh*.35} 10 ${right} 10 H${width-14} Q${width} 10 ${width} 24 V66 Q${width} 80 ${width-14} 80 H14 Q0 80 0 66 V24 Q0 10 14 10 Z`;
}
export function MobileNavigation(){
 const {pathname,hash}=useLocation();
 const navigate=useNavigate();
 const view=useSyncExternalStore(subscribeAccount,accountModal,()=>null);
 const reduced=useSyncExternalStore(subscribeMotionPreference,motionPreference,()=>true);
 const [accountTab,setAccountTab]=useState<number|null>(null);
 const routeIndex=pathname.startsWith('/stays')||pathname.startsWith('/destinations')?1:pathname==='/saved'?2:pathname==='/bookings'||(pathname==='/account'&&hash==='#trips')?3:pathname==='/account'?4:0;
 const activeIndex=view?(accountTab??(view==='bookings'?3:4)):routeIndex;
 const checkout=pathname.startsWith('/checkout/');
 const nav=useRef<HTMLElement|null>(null);
 const [width,setWidth]=useState(360);
 const target=useMotionValue(activeIndex);
 const position=useSpring(target,{stiffness:360,damping:32,mass:.8});
 const path=useTransform(position,index=>barPath(index,width));
 const bubbleX=useTransform(position,index=>tabCenter(index,width)-24);
 useEffect(()=>{if(reduced){target.set(activeIndex);position.jump(activeIndex);}else target.set(activeIndex);},[activeIndex,reduced,target,position]);
 useEffect(()=>{if(!view)setAccountTab(null);},[view]);
 useLayoutEffect(()=>{
  if(!nav.current)return;
  const resize=new ResizeObserver(([entry])=>setWidth(entry.target.getBoundingClientRect().width));
  setWidth(nav.current.clientWidth);resize.observe(nav.current);return()=>resize.disconnect();
 },[checkout]);
 if(checkout)return null;
 const ActiveIcon=icons[activeIndex];
 function account(index:number){if(!guestSession()){setAccountTab(index);openAccount('signin');return;}navigate(index===3?'/account#trips':'/account#profile');}
 return <nav ref={nav} className="mobile-app-navigation sculpted-mobile-navigation" aria-label="Mobile navigation">
  <svg className="mobile-nav-surface" width="100%" height="80" aria-hidden="true"><motion.path d={path}/></svg>
  <motion.div className="mobile-nav-bubble" style={{x:bubbleX}} aria-hidden="true"><AnimatePresence initial={false} mode="wait"><motion.span key={activeIndex} initial={reduced?false:{opacity:0,scale:.8}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:.8}} transition={{duration:reduced?0:.12}}><ActiveIcon size={23} strokeWidth={1.8}/></motion.span></AnimatePresence></motion.div>
  {items.map(({to,label,icon:Icon},index)=><NavLink key={to} to={to} end={to==='/'} className={()=>activeIndex===index?'active':''}><Icon size={21}/><span>{label}</span></NavLink>)}
  <button type="button" className={activeIndex===3?'active':undefined} aria-pressed={activeIndex===3} onClick={()=>account(3)}><Ticket size={21}/><span>Bookings</span></button>
  <button type="button" className={activeIndex===4?'active':undefined} aria-pressed={activeIndex===4} onClick={()=>account(4)}><UserRound size={21}/><span>Account</span></button>
 </nav>;
}

export function MobileBookingShortcut(){
 const [nearBooking,setNearBooking]=useState(false);
 useEffect(()=>{
  const target=document.getElementById('stay-booking');
  if(!target)return;
  const observer=new IntersectionObserver(([entry])=>setNearBooking(entry.isIntersecting),{threshold:0});
  observer.observe(target);return()=>observer.disconnect();
 },[]);
 return <a className={`mobile-booking-shortcut${nearBooking?' is-near-booking':''}`} href="#stay-booking"><BedDouble size={18}/>Booking summary</a>;
}
