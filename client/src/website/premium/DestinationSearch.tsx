import {useEffect,useId,useRef,useState} from 'react';
import {MapPin,Search,BedDouble} from 'lucide-react';
import {normalizePlace} from '../../../../shared/catalogue.mjs';
import './destination-search.css';
type Suggestion={name:string;detail:string;kind:'city'|'hotel'};
export function DestinationSearch({value,onChange,onBlur,cities,hotels}:{value:string;onChange:(value:string)=>void;onBlur:()=>void;cities:string[];hotels:{name:string;destination:string}[]}){
 const id=useId(),root=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null);
 const [open,setOpen]=useState(false),[active,setActive]=useState(-1);
 const query=normalizePlace(value);
 const options:Suggestion[]=[...cities.map(name=>({name,detail:'Destination',kind:'city' as const})),...hotels.map(h=>({name:h.name,detail:h.destination?`Property · ${h.destination}`:'Property',kind:'hotel' as const}))];
 const seen=new Set<string>();
 const matches=query?options.filter(o=>{const key=normalizePlace(o.name);if(seen.has(key)||!key.includes(query))return false;seen.add(key);return true;}).sort((a,b)=>Number(normalizePlace(b.name).startsWith(query))-Number(normalizePlace(a.name).startsWith(query))).slice(0,8):[];
 const visible=open&&!!query;
 const choose=(option:Suggestion)=>{onChange(option.name);setOpen(false);setActive(-1);input.current?.focus();};
 useEffect(()=>{const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node)){setOpen(false);setActive(-1);}};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[]);
 useEffect(()=>{setActive(-1);setOpen(false);},[cities.length,hotels.length]);
 return <div className="destination-field destination-autocomplete" ref={root}><span id={`${id}-label`}><MapPin size={15}/>DESTINATION</span><input ref={input} name="destination" role="combobox" aria-labelledby={`${id}-label`} aria-autocomplete="list" aria-expanded={visible} aria-controls={visible?`${id}-options`:undefined} aria-activedescendant={visible&&active>=0&&matches[active]?`${id}-option-${active}`:undefined} autoComplete="off" placeholder="City or property name" value={value} onFocus={()=>{setOpen(!!query);setActive(-1);}} onChange={event=>{onChange(event.target.value);setOpen(true);setActive(-1);}} onBlur={event=>{onBlur();if(!root.current?.contains(event.relatedTarget as Node)){setOpen(false);setActive(-1);}}} onKeyDown={event=>{
 if(event.key==='Escape'){event.preventDefault();setOpen(false);setActive(-1);}
 if((event.key==='ArrowDown'||event.key==='ArrowUp')&&query){event.preventDefault();setOpen(true);setActive(previous=>matches.length?(event.key==='ArrowDown'?(previous+1)%matches.length:(previous<=0?matches.length-1:previous-1)):-1);}
 if(event.key==='Enter'&&visible&&active>=0&&matches[active]){event.preventDefault();choose(matches[active]);}
 }}/>{visible&&<div className="destination-suggestions" id={`${id}-options`} role="listbox" aria-label="Matching destinations and properties">{matches.length?matches.map((option,index)=><button type="button" role="option" id={`${id}-option-${index}`} aria-selected={active===index} tabIndex={-1} key={`${option.kind}-${option.name}`} onMouseDown={event=>event.preventDefault()} onMouseEnter={()=>setActive(index)} onClick={()=>choose(option)}>{option.kind==='city'?<MapPin size={19}/>:<BedDouble size={19}/>}<div><strong>{option.name}</strong><small>{option.detail}</small></div></button>):<p role="status"><Search size={17}/>No matches. Try another city or hotel name.</p>}</div>}</div>;
}
