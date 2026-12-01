import {createContext,useContext,type ReactNode} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useLocation} from 'react-router-dom';
import {defaultWebsite} from '../../../../shared/websiteDefaults.mjs';
import {publicAPI,today,nextDay} from '../api';
import type {Property} from './data';
import {normalizePlace} from '../../../../shared/catalogue.mjs';
import {destinationImage} from '../../../../shared/destinationImages.mjs';
const Context=createContext<any>(null);
export function PremiumProvider({children}:{children:ReactNode}) {
  const location=useLocation();
  const params=new URLSearchParams(location.search);
  const values={checkin:params.get('checkin')||today(),checkout:params.get('checkout')||nextDay(),adults:Number(params.get('adults'))||2,children:Number(params.get('children'))||0,rooms:Number(params.get('rooms'))||1};
  const settings=useQuery({queryKey:['public-website'],queryFn:()=>publicAPI(''),refetchInterval:30000});
  const hotels=useQuery({queryKey:['premium-hotels',values],queryFn:()=>publicAPI(`/hotels?${new URLSearchParams(Object.entries(values).map(([k,v])=>[k,String(v)]))}`),refetchInterval:30000});
  const site={...defaultWebsite,...settings.data};
  const properties:Property[]=(hotels.data||[]).map((h:any)=>({...h,id:h.slug,image:h.cover}));
  const collection=site.collection.map((entry:any)=>{
    const match=properties.find(p=>p.id===entry.slug||p.name.toLowerCase()===entry.name.toLowerCase());
    return {...entry,id:entry.slug,href:match?`/stays/${match.id}`:`/contact?propertyName=${encodeURIComponent(entry.name)}`,price:match?.price};
  });
  const destinations=site.destinations.map((d:any)=>({...d,image:d.image?.trim()||destinationImage(d.name),tag:d.caption}));
  const allDestinations=[...new Map([...destinations.map((d:any)=>d.name),...collection.map((p:any)=>p.destination),...properties.map(p=>p.destination)].filter(Boolean).map(name=>[normalizePlace(name),name])).values()];
  return <Context.Provider value={{site,properties,collection,destinations,allDestinations,values,isPending:hotels.isPending,isError:hotels.isError,error:hotels.error,refetch:hotels.refetch}}>{children}</Context.Provider>;
}
export function usePremium(){const data=useContext(Context);if(!data)throw new Error('PremiumProvider is required');return data;}
export function useLiveProperty(slug:string,values:Record<string,string|number>){
  const valid=!!values.checkin&&!!values.checkout&&String(values.checkout)>String(values.checkin);
  const query=useQuery({queryKey:['premium-availability',slug,values],enabled:valid,queryFn:()=>publicAPI(`/hotels?${new URLSearchParams(Object.entries(values).map(([k,v])=>[k,String(v)]))}`),refetchInterval:15000});
  return {...query,property:query.data?.find((p:any)=>p.slug===slug)};
}
