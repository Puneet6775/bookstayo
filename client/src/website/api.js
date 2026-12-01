import { useQuery } from '@tanstack/react-query';
export const money = value => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value||0);
export const today = () => new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
export const nextDay = (day=today()) => new Date(Date.parse(day)+86400000).toISOString().slice(0,10);
export const dateLabel = value => new Date(`${value}T12:00:00`).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
export async function publicAPI(path,body) {
  const base=(import.meta.env.VITE_API_BASE_URL||'/api').replace(/\/$/,'');
  const response=await fetch(`${base}/website${path}`,{...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),cache:'no-store'});
  const data=await response.json(); if(!response.ok)throw new Error(data.error||'We couldn’t complete that request. Please try again.');return data;
}
export function searchValues() {
  const params=new URLSearchParams(location.search);
  return {destination:params.get('destination')||'',checkin:params.get('checkin')||today(),checkout:params.get('checkout')||nextDay(),adults:Number(params.get('adults'))||2,children:Number(params.get('children'))||0,rooms:Number(params.get('rooms'))||1};
}
export function useHotels(values=searchValues()) {
  return useQuery({queryKey:['public-hotels',values],queryFn:()=>publicAPI(`/hotels?${new URLSearchParams(values)}`),refetchInterval:30000});
}
export function useTrips() {return useQuery({queryKey:['public-trips'],queryFn:()=>publicAPI('/trips'),refetchInterval:30000});}
