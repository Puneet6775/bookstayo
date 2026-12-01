import {localToday} from './search';
import {nextDay} from '../api';
export type StayValues={checkin:string;checkout:string;adults:number;children:number;rooms:number};
export function stayValuesFromSearch(params:URLSearchParams):StayValues{
 return {checkin:params.get('checkin')||localToday(),checkout:params.get('checkout')||nextDay(),adults:Number(params.get('adults'))||2,children:Number(params.get('children'))||0,rooms:Number(params.get('rooms'))||1};
}
export function StayDateFields({values,onChange}:{values:StayValues;onChange:(values:StayValues)=>void}){
 return <div className="panel-fields">{(Object.keys(values) as (keyof StayValues)[]).map(key=><label key={key}>{({checkin:'Check-in',checkout:'Check-out',adults:'Adults',children:'Children',rooms:'Rooms'})[key]}<input name={key} type={key.startsWith('check')?'date':'number'} min={key==='checkin'?localToday():key==='checkout'?nextDay(values.checkin):key==='children'?0:1} max={key==='rooms'?6:key==='adults'?12:key==='children'?8:undefined} value={values[key]} onChange={event=>{
  const next={...values,[key]:key.startsWith('check')?event.target.value:Math.max(key==='children'?0:1,Number(event.target.value)||0)};
  if(key==='checkin'&&next.checkin>=next.checkout)next.checkout=nextDay(next.checkin);
  onChange(next);
 }}/></label>)}</div>;
}
