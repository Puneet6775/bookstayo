/// <reference types="vite/client" />
import {useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import {Building2,FileText,Eye,Download,ZoomIn,X,MapPin,Leaf,Heart,MessageCircle} from 'lucide-react';
import {usePremium} from './CRMContext';
import {Photo} from './Photo';
import {Reveal} from './ui';
import {HotelFacilities,OurGallery} from './HospitalitySections';
import './about-page.css';

const certificates=[
 {title:'Certificate of Incorporation',category:'COMPANY REGISTRATION',description:'Company incorporation document issued by the Ministry of Corporate Affairs.',image:'/imported/bookstayo/c31dbe3b81281010.jpg',filename:'bookstayo-certificate-of-incorporation.jpg',draft:false},
 {title:'GST Registration Certificate',category:'TAX REGISTRATION',description:'GST registration for Any Hotel Booking Private Limited.',image:'/imported/bookstayo/d2eb93b9eabe653c.jpg',filename:'bookstayo-gst-registration.jpg',draft:false},
 {title:'ISO 9001:2015 documentation',category:'QUALITY MANAGEMENT',description:'Quality management document for hotel booking services. The supplied document is marked QMS-DRAFT.',image:'/imported/bookstayo/ce1c6c1f9fb0d089.jpg',filename:'bookstayo-iso-9001-draft.jpg',draft:true},
];
const story=[
 "Welcome to Bookstayo, a collection of boutique and heritage stays, where comfort meets tranquillity. Nestled in nature’s embrace across breathtaking destinations like Mussoorie’s hills, Goa’s coastline, and the quiet countryside beyond Delhi, our curated stays offer an escape into refined comfort, warm hospitality, and unforgettable landscapes.",
 "Every property we feature is handpicked for its character — from cozy hillside retreats to sun-soaked coastal homes — so that no matter where you choose to stay, you’re welcomed into a space designed for rest, discovery, and genuine hospitality. Whether you’re planning a quiet weekend getaway or a longer escape into nature, Bookstayo makes it simple to find a stay that feels like home.",
];
export function AboutPage(){
 const {site,collection}=usePremium();
 const [selected,setSelected]=useState<number|null>(null);
 const [zoomed,setZoomed]=useState(false);
 const documentTrigger=useRef<HTMLButtonElement|null>(null);
 const certificate=selected===null?null:certificates[selected];
 return <div className="bookstayo-about">
  <section className="section page about-story-page">
   <Reveal className="about-story-hero"><div><p className="eyebrow">THE SPIRIT OF BOOKSTAYO</p><h1>{site.aboutTitle}<br/><em>{site.aboutTitleAccent}</em></h1><p className="about-story-lead">{site.aboutBody}</p><Link className="button" to="/destinations">Find your somewhere</Link></div><div className="about-story-photo"><Photo src={collection[0]?.image||'/media/stay-lobby.jpg'} alt={collection[0]?.name||'A BookStayo boutique stay'}/><span>Beautiful spaces. Thoughtful escapes.</span></div></Reveal>
   <nav className="about-section-links" aria-label="About BookStayo sections"><a href="#our-story">Our story</a><a href="#company-information">Company information</a><a href="#company-certificates">Our documents</a></nav>
   <section className="about-story-copy" id="our-story"><div><p className="eyebrow">A WARMER WELCOME</p><h2>A place to pause.<br/><em>A stay to remember.</em></h2></div><div>{story.map(text=><p key={text}>{text}</p>)}</div></section>
   <div className="about-story-values">{[{Icon:Leaf,title:'Closer to nature',text:'From Mussoorie’s hills to Goa’s coastline and the countryside beyond Delhi.'},{Icon:Heart,title:'Handpicked character',text:'Boutique and heritage stays selected for their setting, comfort and personality.'},{Icon:MessageCircle,title:'Warm hospitality',text:'A personal welcome, thoughtful spaces and room to make your own memories.'}].map(({Icon,title,text})=><Reveal key={title}><Icon size={25}/><h3>{title}</h3><p>{text}</p></Reveal>)}</div>
   <section className="about-company-card" id="company-information" aria-labelledby="about-company-heading"><div className="about-company-intro"><Building2 size={28}/><p className="eyebrow">THE COMPANY BEHIND YOUR STAY</p><h2 id="about-company-heading">Any Hotel Booking<br/>Private Limited</h2><p>Company details, addresses and business documents, together in one place.</p></div><div className="about-company-facts"><dl><div><dt>Corporate Identity Number (CIN)</dt><dd>U79110UW2026PTC252625</dd></div><div><dt>GST Identification Number</dt><dd>09ABFCA5889E1ZA</dd></div></dl><div className="about-address"><MapPin size={18}/><div><h3>Office address</h3><address>R k Warma Road, clear Villa estate, Big Ben, Mussoorie Uttarakhand</address></div></div><div className="about-address"><Building2 size={18}/><div><h3>Registered address</h3><address>House No. 30, Hoh. Sadakwala Chainpura Behsuma Meerut, Uttar Pradesh, 250404- India</address></div></div></div></section>
   <section className="about-documents" id="company-certificates" aria-labelledby="about-documents-heading"><div className="about-documents-heading"><div><p className="eyebrow">OPEN FOR A CLOSER LOOK</p><h2 id="about-documents-heading">Our registrations.<br/><em>Your peace of mind.</em></h2></div><p>Browse the company documents published on our original website. Select a document to read it in full or save a copy.</p></div><div className="about-document-grid">{certificates.map((doc,index)=><article className="about-document-card" key={doc.title}><button className="about-document-preview" onClick={event=>{documentTrigger.current=event.currentTarget;setZoomed(false);setSelected(index);}} aria-label={`View ${doc.title}`}><img src={doc.image} alt={doc.title} loading="lazy" width={1241} height={1754}/><span><Eye size={17}/>View document</span></button><div className="about-document-copy"><p className="eyebrow">{doc.category}</p><h3>{doc.title}</h3>{doc.draft&&<span className="about-document-draft">Draft document</span>}<p>{doc.description}</p><div className="about-document-actions"><button onClick={event=>{documentTrigger.current=event.currentTarget;setZoomed(false);setSelected(index);}}><FileText size={17}/>View full size</button><a href={doc.image} download={doc.filename} aria-label={`Download ${doc.title}`}><Download size={18}/><span className="sr-only">Download</span></a></div></div></article>)}</div></section>
  </section>
  <HotelFacilities/><OurGallery/>
  <Dialog.Root open={certificate!==null} onOpenChange={open=>{if(!open)setSelected(null);}}><Dialog.Portal><Dialog.Overlay className="overlay about-document-overlay"/><Dialog.Content className="about-document-modal" onCloseAutoFocus={event=>{event.preventDefault();documentTrigger.current?.focus({preventScroll:true});}}><header><div><Dialog.Title>{certificate?.title}</Dialog.Title><Dialog.Description>{certificate?.draft?'Draft document · QMS-DRAFT':'Company document · Any Hotel Booking Private Limited'}</Dialog.Description></div><Dialog.Close className="about-document-close" aria-label="Close document"><X size={22}/></Dialog.Close></header><div className="about-document-scroll" data-lenis-prevent>{certificate&&<img src={certificate.image} alt={certificate.title} style={zoomed?{width:"200%",maxWidth:1700}:undefined}/>}</div><div className="about-document-toolbar"><button aria-pressed={zoomed} onClick={()=>setZoomed(value=>!value)}><ZoomIn size={17}/>{zoomed?"Fit to screen":"Zoom in"}</button>{certificate&&<><a href={certificate.image} download={certificate.filename}><Download size={17}/>Download document</a><a href={certificate.image} target="_blank" rel="noopener noreferrer">Open original image</a></>}</div></Dialog.Content></Dialog.Portal></Dialog.Root>
 </div>;
}
