import {BedDouble,CalendarCheck2,ShieldCheck} from 'lucide-react';
import {useState} from 'react';
import {useNavigate,useSearchParams} from 'react-router-dom';
import {searchSchema,localToday} from './search';
import {nextDay} from '../api';
import {useLiveProperty} from './CRMContext';
import {money,type Property} from './data';
export function BookingPanel({property,room}:{property:Property;room:string}) {
  const navigate=useNavigate(),[params]=useSearchParams();
  const [values,setValues]=useState({checkin:params.get('checkin')||localToday(),checkout:params.get('checkout')||nextDay(),adults:Number(params.get('adults')||2),children:Number(params.get('children')||0),rooms:Number(params.get('rooms')||1)});
  const [error,setError]=useState('');
  const live=useLiveProperty(property.slug,values);
  const selected=live.property?.roomTypes.find((r:any)=>r.name===room)||property.roomTypes.find(r=>r.name===room);
  const nights=Math.max(0,(Date.parse(values.checkout)-Date.parse(values.checkin))/86400000)||0;
  const price=selected?.nightly??property.price;
  const subtotal=selected?.nightly ? (selected.staySubtotal??selected.nightly*nights)*values.rooms : null;
  const fits=!selected?.maxOcc || selected.maxOcc*values.rooms>=values.adults+values.children;
  const canBook=Boolean(selected&&selected.nightly>0&&selected.available>=values.rooms&&fits&&!live.isError&&!live.isFetching);
  return <aside className="booking-panel"><p className="eyebrow"><CalendarCheck2 size={15}/>YOUR LITTLE ESCAPE</p><h2>{price?money(price):'Let’s plan your stay'}{price&&<small> / room / night</small>}</h2><form noValidate onSubmit={event=>{
    event.preventDefault();const result=searchSchema.safeParse({...values,destination:property.destination});
    if(!result.success){setError(result.error.issues.map(i=>i.message).join('. '));return;}
    if(!canBook){setError('This room is not available for these dates.');return;}
    const search=new URLSearchParams({...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,String(v)])),room,roomTypeId:String(selected?.id||''),property:property.slug,propertyName:property.name});
    navigate(`/checkout/${property.id}?${search}`);
  }}><div className="panel-fields">{Object.entries(values).map(([key,value])=><label key={key}>{({checkin:'Check-in',checkout:'Check-out',adults:'Adults',children:'Children',rooms:'Rooms'} as Record<string,string>)[key]}<input type={key.startsWith('check')?'date':'number'} min={key==='checkin'?localToday():key==='checkout'?nextDay(values.checkin):key==='children'?0:1} max={key==='rooms'?6:key==='adults'?12:key==='children'?8:undefined} value={value} onChange={e=>{const next={...values,[key]:key.startsWith('check')?e.target.value:Math.max(key==='children'?0:1,Number(e.target.value)||0)};if(key==='checkin'&&next.checkin>=next.checkout)next.checkout=nextDay(next.checkin);setValues(next);setError('');}}/></label>)}</div>{room&&<p className="selected-room"><BedDouble size={16}/>Selected: {room}</p>}{subtotal!=null&&<div className="panel-total"><p>{nights} nights × {values.rooms} rooms <strong>{money(subtotal)}</strong></p><p>Taxes ({property.taxRate}%) <strong>{money(Math.round(subtotal*property.taxRate/100))}</strong></p><p>Total for your stay <strong>{money(subtotal+Math.round(subtotal*property.taxRate/100))}</strong></p></div>}{live.isFetching&&<p role="status">Checking your dates…</p>}<p className="premium-stock">{canBook?`${selected.available} rooms available for these dates`:live.isFetching?'Checking these dates…':'This room is not available for these dates.'}</p><button className="button" disabled={live.isFetching||!canBook}><BedDouble size={17}/>Book Now</button>{error&&<p className="error" role="alert">{error}</p>}{live.error&&<p role="alert">We couldn’t check availability. Try these dates again.</p>}</form><small><ShieldCheck size={16}/>You’ll enter your details and pay with Razorpay. The confirmation is emailed, and the invoice uses your phone number.</small></aside>;
}
