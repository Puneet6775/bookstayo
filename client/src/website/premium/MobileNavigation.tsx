import {useEffect,useState,useSyncExternalStore} from 'react';
import {NavLink,useLocation} from 'react-router-dom';
import {House,Search,Heart,Ticket,UserRound,BedDouble} from 'lucide-react';
import {accountModal,guestSession,openAccount,subscribeAccount} from '../accountSession';

const items=[{to:'/',label:'Home',icon:House},{to:'/stays',label:'Explore',icon:Search},{to:'/saved',label:'Saved',icon:Heart}];
export function MobileNavigation(){
 const {pathname}=useLocation();
 const view=useSyncExternalStore(subscribeAccount,accountModal,()=>null);
 // Checkout keeps attention on the reservation form and payment controls.
 if(pathname.startsWith('/checkout/'))return null;
 const journal=view==='bookings';
 return <nav className="mobile-app-navigation" aria-label="Mobile navigation">
  {items.map(({to,label,icon:Icon})=><NavLink key={to} to={to} end={to==='/'} className={({isActive})=>isActive||(to==='/stays'&&pathname.startsWith('/destinations'))?'active':undefined}><Icon size={21}/><span>{label}</span></NavLink>)}
  <button type="button" className={journal?'active':undefined} onClick={()=>openAccount(guestSession()?'bookings':'signin')}><Ticket size={21}/><span>Bookings</span></button>
  <button type="button" className={view&&!journal?'active':undefined} onClick={()=>openAccount(guestSession()?'bookings':'signin')}><UserRound size={21}/><span>Account</span></button>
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
 return <a className={`mobile-booking-shortcut${nearBooking?' is-near-booking':''}`} href="#stay-booking"><BedDouble size={18}/>Dates &amp; booking</a>;
}
