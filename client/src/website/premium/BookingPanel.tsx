import {BedDouble,CalendarCheck2,ShieldCheck} from 'lucide-react';
import {useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {searchSchema} from './search';
import {StayDateFields,type StayValues} from './StayDateFields';
import {useLiveProperty} from './CRMContext';
import {money,type Property} from './data';
export function BookingPanel({property,room,values,onChange}:{property:Property;room:string;values:StayValues;onChange:(values:StayValues)=>void}) {
  const navigate=useNavigate();
  const [error,setError]=useState('');
  useEffect(()=>setError(''),[values,room]);
  const live=useLiveProperty(property.slug,values);
  const selected=live.property?.roomTypes.find((r:any)=>r.name===room)||property.roomTypes.find(r=>r.name===room);
  const nights=Math.max(0,(Date.parse(values.checkout)-Date.parse(values.checkin))/86400000)||0;
  const price=selected?.nightly??property.price;
  const subtotal=selected?.nightly ? (selected.staySubtotal??selected.nightly*nights)*values.rooms : null;
  const inStock=Boolean(selected&&selected.available>=values.rooms);
  const priced=Boolean(selected&&Number(selected.nightly)>0);
  const fits=!selected?.maxOcc || selected.maxOcc*values.rooms>=values.adults+values.children;
  const canBook=inStock&&priced&&fits&&!live.isError;
  const stockMessage=!selected?'Choose a room to see availability.':!inStock?'This room is not available for these dates.':!priced?'This room needs a nightly rate before it can be booked.':!fits?`This room sleeps up to ${selected.maxOcc} guests. Add another room or choose a larger one.`:`${selected.available} ${selected.available===1?'room':'rooms'} available for these dates`;
  return <aside className="booking-panel"><p className="eyebrow"><CalendarCheck2 size={15}/>YOUR LITTLE ESCAPE</p><h2>{price?money(price):'Let’s plan your stay'}{price&&<small> / room / night</small>}</h2><form noValidate onSubmit={event=>{
    event.preventDefault();const result=searchSchema.safeParse({...values,destination:property.destination});
    if(!result.success){setError(result.error.issues.map(i=>i.message).join('. '));return;}
    if(!canBook){setError(stockMessage);return;}
    const search=new URLSearchParams({...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,String(v)])),room,roomTypeId:String(selected?.id||''),property:property.slug,propertyName:property.name});
    navigate(`/checkout/${property.id}?${search}`);
  }}><div className="booking-panel-date-fields"><StayDateFields values={values} onChange={next=>{onChange(next);setError('');}}/></div>{room&&<p className="selected-room"><BedDouble size={16}/>Selected: {room}</p>}{subtotal!=null&&<div className="panel-total"><p>{nights} nights × {values.rooms} rooms <strong>{money(subtotal)}</strong></p><p>Taxes ({property.taxRate}%) <strong>{money(Math.round(subtotal*property.taxRate/100))}</strong></p><p>Total for your stay <strong>{money(subtotal+Math.round(subtotal*property.taxRate/100))}</strong></p></div>}<p className="premium-stock">{live.isFetching&&!selected?'Checking availability…':stockMessage}</p><button className="button" disabled={!canBook}><BedDouble size={17}/>Book Now</button>{error&&<p className="error" role="alert">{error}</p>}{live.error&&<p role="alert">We couldn’t check availability. Try these dates again.</p>}</form><small><ShieldCheck size={16}/>You’ll enter your details and pay with Razorpay. The confirmation is emailed, and the invoice uses your phone number.</small></aside>;
}
