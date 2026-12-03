import { createHash } from 'node:crypto';
export const normalizeName=value=>String(value||'').toLowerCase().replace(/&amp;/g,'&').replace(/[^a-z0-9]/g,'');
export const rawHotel=payload=>payload?.hotel?.hotel || payload?.hotel || payload;
export function stripMarkup(value=''){return String(value).replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();}
export function buildLegacyPlan({api,pages,media,existingHotels=[],existingRooms=[],contentDefaults}) {
 const assets=new Map(media.assets.filter(a=>a.publicPath).map(a=>[a.url,a.publicPath]));
 const sourceURL=path=>new URL(path,'https://bookstayo.com').href;
 const local=path=>path?assets.get(sourceURL(path))||null:null;
 const existingIds=new Set(existingHotels.map(h=>h.hotelId).filter(Boolean));
 const assigned=new Set(existingIds);const mappings=new Map();const issues=[];
 const hotelPages=new Map(pages.filter(p=>p.kind==='hotel').map(p=>[p.slug,p]));
 const destinationPages=pages.filter(p=>p.kind==='destination');
 const destinationFor=slug=>destinationPages.find(p=>p.links.some(l=>{try{return new URL(l.url).pathname===`/hotels/${slug}`;}catch{return false;}}));
 const properties=[];
 for(const payload of api.hotels){
  const h=rawHotel(payload),legacyId=Number(h.hotel_id),page=hotelPages.get(h.slug);
  const existing=existingHotels.find(x=>Number(x.sourceData?.legacyHotelId)===legacyId)||existingHotels.find(x=>x.site?.slug===h.slug)||existingHotels.find(x=>normalizeName(x.name)===normalizeName(h.name));
  let hotelId=existing?.hotelId;
  if(!hotelId){hotelId=legacyId;if(assigned.has(hotelId)){hotelId=100000+legacyId;while(assigned.has(hotelId))hotelId++;issues.push({hotel:h.name,issue:`Legacy hotel ID ${legacyId} was already used; assigned ${hotelId}.`});}assigned.add(hotelId);}
  mappings.set(legacyId,hotelId);
  const destination=destinationFor(h.slug);
  const knownDestinations=destinationPages.map(p=>p.headings.find(x=>x.tag==='h1')?.text||p.slug.replaceAll('-',' '));
  const address=normalizeName(h.location_address);
  const explicitDestination=knownDestinations.find(name=>address.includes(normalizeName(name))||(name.toLowerCase()==='nanital'&&address.includes('nainital'))||(name.toLowerCase()==='jim corbett'&&address.includes('corbett')))||(/\bNoida\b/i.test(h.location_address)?'Noida':'');
  const destinationName=destination?.headings.find(x=>x.tag==='h1')?.text||explicitDestination;

  const galleryPayload=payload.gallery||[];
  const imageSources=[...galleryPayload.flatMap(g=>g.images||[]),...(page?.images||[]).map(x=>x.url),...(page?.backgroundImages||[])].filter(x=>x&&!/(?:logo|favicon|payment|icon|footer|loading|dummy|placeholder)/i.test(x));
  const pageCover=page?.metadata?.['og:image'];
  const exactCover=pageCover?local(pageCover):null;
  const allImages=[...new Set(imageSources.map(local).filter(Boolean))];
  const gallery=[...new Set(galleryPayload.flatMap(g=>g.images||[]).map(local).filter(Boolean))];
  const cover=exactCover||gallery[0]||allImages[0]||'';
  const description=(page?.description||'').replace(/^About This Hotel\s*/i,'').trim();
  const hotelIssues=[];
  if(!destinationName)hotelIssues.push('Destination was not identifiable from public destination pages.');
  if(!description)hotelIssues.push('No hotel description was published on the source page.');
  if(!cover)hotelIssues.push('No downloadable property cover was found.');
  if(existing?.address && h.location_address && existing.address!==h.location_address)hotelIssues.push('Existing CRM address differs from the source; existing value preserved.');
  const rooms=(payload.room_types||[]).map(r=>{
   const attributes=page?.roomInputs.find(input=>String(input.attributes.value)===String(r.option_value_id))?.attributes||{};
   const reportedGuests=Number(attributes['data-max-guests'])||0;
   const maxOcc=reportedGuests>1?reportedGuests:0;
   const category=galleryPayload.find(g=>normalizeName(g.category)===normalizeName(r.name));
   const roomImages=(category?.images||[]).map(local).filter(Boolean);
   const price=Number(r.price)||0,quantity=Number(r.quantity)||0;
   if(price<=0)hotelIssues.push(`${r.name}: source price is not set; retained as 0 for review, not enabled for booking.`);
   if(!maxOcc)hotelIssues.push(`${r.name}: guest capacity was not exposed; confirm before enabling bookings.`);
   const previous=existingRooms.find(room=>room.hotelId===hotelId&&(Number(room.optionValueId)===Number(r.option_value_id)||normalizeName(room.type)===normalizeName(r.name)));
   return {hotelId,hotelName:h.name,number:previous?.number||`H${hotelId}-R${r.option_value_id}`,type:r.name,optionValueId:Number(r.option_value_id),basePrice:price,quantity,maxOcc:maxOcc||2,
    images:roomImages.length?roomImages:gallery.slice(0,8),amenities:previous?.amenities||[],status:'Available',
    sourceData:{legacyHotelId:legacyId,legacyRoomTypeId:r.option_value_id,raw:r,quickFacts:attributes,capacityVerified:maxOcc>1,importedFrom:'https://bookstayo.com',capturedAt:api.capturedAt}};
  });
  const amenities=[...new Set(page?.amenities||[])];
  const sourceData={legacyHotelId:legacyId,sourceUrl:`https://bookstayo.com/hotels/${h.slug}`,capturedAt:api.capturedAt,raw:payload,
    publishedDescription:description,mapEmbed:h.map_embed||'',roomTypeCount:rooms.length,galleryCategories:galleryPayload.map(g=>({name:g.category,images:(g.images||[]).map(local).filter(Boolean)})),
    mediaUrls:[...new Set(imageSources.map(sourceURL))],reviewRequired:hotelIssues};
  properties.push({hotelId,legacyId,existing:Boolean(existing),name:h.name,address:h.location_address||'',destination:destinationName,rooms,
    fields:{name:h.name,address:h.location_address||'',sourceData,
      site:{slug:h.slug,published:false,featured:false,destination:destinationName,propertyType:/villa|farmhouse/i.test(h.name)?'Villa':/resort/i.test(h.name)?'Resort':/homestay/i.test(h.name)?'Homestay':'Hotel',description,
        cover,gallery:gallery.length?gallery:allImages.slice(0,30),videos:(page?.videos||[]).map(local).filter(Boolean),amenities,policies:'',allowPayAtProperty:false}},issues:hotelIssues});
  issues.push(...hotelIssues.map(issue=>({hotel:h.name,issue})));
 }
 const archives=pages.map(page=>({sourceUrl:page.url,kind:page.kind,slug:page.slug,title:page.headings.find(h=>h.tag==='h1')?.text||page.title,text:page.text,
   media:[...page.images.map(img=>({originalUrl:img.url,localPath:local(img.url)||'',alt:img.alt})),...(page.videos||[]).map(url=>({originalUrl:url,localPath:local(url)||'',alt:'Video'}))],sourceData:page,capturedAt:api.capturedAt}));
 for(const property of properties)for(const category of property.fields.sourceData.galleryCategories||[]){
  if(/cafe|restaurant|dining|\bbar\b/i.test(category.name))archives.push({sourceUrl:`https://bookstayo.com/hotels/${property.fields.site.slug}#gallery-${normalizeName(category.name)}`,kind:'restaurant',slug:normalizeName(category.name),title:category.name,text:`${category.name} — dining venue shown in the ${property.name} gallery. The source did not publish a separate restaurant page or menu.`,media:category.images.map(localPath=>({localPath,originalUrl:'',alt:category.name})),sourceData:{hotelId:property.hotelId,legacyHotelId:property.legacyId,category},capturedAt:api.capturedAt});
 }
 for(const archive of archives){const property=properties.find(p=>p.fields.sourceData.sourceUrl===archive.sourceUrl);if(property)archive.sourceData={page:archive.sourceData,hotel:property.fields.sourceData.raw};}
 for(const order of api.orders){const id=order.order?.order_id;if(id!=null)archives.push({sourceUrl:`https://bookstayo.com/api/orders/${id}`,kind:'order',slug:String(id),title:`Legacy order #${id}`,text:`Historical order #${id}. Private customer and billing details are preserved in the original source data.`,media:[],sourceData:order,capturedAt:api.capturedAt});}
 const draft=JSON.parse(JSON.stringify(contentDefaults));
 draft.collection=properties.filter(p=>p.fields.site.cover).map(p=>({slug:p.fields.site.slug,name:p.name,destination:p.destination,image:p.fields.site.cover}));
 draft.destinations=destinationPages.map(p=>{const image=p.images.find(i=>/(?:destination|location)/i.test(i.url)&&local(i.url));return {name:p.headings.find(h=>h.tag==='h1')?.text||p.slug,caption:p.paragraphs.find(t=>t.length>30&&t.length<180)||'',image:local(image?.url)||contentDefaults.destinations.find(d=>normalizeName(d.name)===normalizeName(p.slug))?.image||''};}).filter(d=>d.name);
 const capturedPolicies=[];
 const policyAliases={'privacy-policy':'privacy','terms-and-conditions':'terms'};
 for(const p of pages.filter(p=>p.kind==='policy')){
  if(p.text.length<200){issues.push({page:p.url,issue:'The live policy page has no substantive body text. Raw response archived.'});continue;}
  const slug=policyAliases[p.slug]||p.slug;const record={slug,title:p.headings.find(h=>h.tag==='h1')?.text||p.title,body:p.text};capturedPolicies.push(record);const index=draft.pages.findIndex(p=>p.slug===slug);if(index<0)draft.pages.push(record);else draft.pages[index]=record;
 }
 return {version:1,source:'https://bookstayo.com',capturedAt:api.capturedAt,properties,archives,sourceOrders:api.orders,hotelIdMap:Object.fromEntries(mappings),websiteDraft:draft,capturedPolicies,issues,
  summary:{hotels:properties.length,roomTypes:properties.reduce((n,h)=>n+h.rooms.length,0),sourceOrders:api.orders.length,pages:pages.length,destinations:destinationPages.length,policies:pages.filter(p=>p.kind==='policy').length,standaloneRestaurants:pages.filter(p=>p.kind==='restaurant').length,diningVenues:archives.filter(p=>p.kind==='restaurant').length,assets:media.assets.length,publicImages:media.assets.filter(a=>a.publicPath).length,unpricedRoomTypes:properties.flatMap(p=>p.rooms).filter(r=>r.basePrice<=0).length}};
}
