import {CalendarDays} from 'lucide-react';
import {localToday} from './search';
import {nextDay} from '../api';
export type StayValues={checkin:string;checkout:string;adults:number;children:number;rooms:number};
export function stayValuesFromSearch(params:URLSearchParams):StayValues{
 return {checkin:params.get('checkin')||localToday(),checkout:params.get('checkout')||nextDay(),adults:Number(params.get('adults'))||2,children:Number(params.get('children'))||0,rooms:Number(params.get('rooms'))||1};
}
const fieldNames={checkin:'Check-in',checkout:'Check-out',adults:'Adults',children:'Children',rooms:'Rooms'};
function displayDate(value:string){
 const date=new Date(value+'T12:00:00');
 return Number.isNaN(date.getTime())?'Select date':new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'}).format(date);
}
export function StayDateFields({values,onChange}:{values:StayValues;onChange:(values:StayValues)=>void}){
 return <div className="panel-fields">{(Object.keys(values) as (keyof StayValues)[]).map(key=>{
  const dateField=key==='checkin'||key==='checkout';
  const input=<input name={key} aria-label={fieldNames[key]} type={dateField?'date':'number'} min={key==='checkin'?localToday():key==='checkout'?nextDay(values.checkin):key==='children'?0:1} max={key==='rooms'?6:key==='adults'?12:key==='children'?8:undefined} value={values[key]} onChange={event=>{
   const next={...values,[key]:dateField?event.target.value:Math.max(key==='children'?0:1,Number(event.target.value)||0)};
   if(key==='checkin'&&next.checkin>=next.checkout)next.checkout=nextDay(next.checkin);
   onChange(next);
  }}/>;
  return <label key={key}>{fieldNames[key]}{dateField?<span className="stay-date-control"><span className="stay-date-display" aria-hidden="true"><span>{displayDate(String(values[key]))}</span><CalendarDays size={15}/></span>{input}</span>:input}</label>;
 })}</div>;
}
