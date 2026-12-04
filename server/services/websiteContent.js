import { defaultWebsite } from '../../shared/websiteDefaults.mjs';
import { normalizePlace } from '../../shared/catalogue.mjs';
import { destinationImage } from '../../shared/destinationImages.mjs';
export { defaultWebsite };
import { fail } from './localInventory.js';
export function text(value,label,max=20000) {
  if(typeof value!=='string'||value.length>max) throw fail(`${label} must be text of at most ${max} characters.`);
  return value.trim();
}
export function image(value) {
  const url=text(value,'Image',6000000);
  if(url && !/^\/(?!\/)/.test(url) && !/^https:\/\//.test(url) && !/^data:image\/(jpeg|png|webp);base64,/.test(url)) throw fail('Use a local image, an HTTPS URL, or a JPEG, PNG or WebP upload.');
  return url;
}
export function slug(value) {const s=text(value,'Slug',100); if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s))throw fail('Use a lowercase URL slug with letters, numbers and hyphens.');return s;}
export function list(value,label,max=40) {if(!Array.isArray(value)||value.length>max)throw fail(`${label} must be a list with at most ${max} entries.`);return value;}
export function validateWebsite(value) {
  const result={};
  for(const [key,fallback] of Object.entries(defaultWebsite)) {
    if(Array.isArray(fallback)) continue;
    result[key]=key.endsWith('Image')?image(value[key]??fallback):text(value[key]??fallback,key);
  }
  for(const key of ['instagram','facebook'])if(result[key]&&!/^https:\/\//.test(result[key]))throw fail('Social links must use HTTPS.');
  if(result.email && !/^\S+@\S+\.\S+$/.test(result.email))throw fail('Enter a valid contact email.');
  for(const [key,fields] of Object.entries({destinations:['name','caption','image'],features:['title','text'],collection:['slug','name','destination','image'],heroReels:['image','name'],facilities:['name','text'],faqs:['question','answer'],pages:['slug','title','body']})) {
    result[key]=list(value[key]??defaultWebsite[key],key).map(row=>Object.fromEntries(fields.map(field=>[field,field==='image'?image(row[field]):field==='slug'?slug(row[field]):text(row[field],field,50000)])));
  }
  if(new Set(result.pages.map(p=>p.slug)).size!==result.pages.length)throw fail('Page slugs must be unique.');
  return result;
}
export function validateProperty(input) {
  const site={slug:slug(input.slug),published:input.published===true,featured:input.featured===true,allowPayAtProperty:input.allowPayAtProperty===true,
    destination:text(input.destination,'Destination',200),propertyType:text(input.propertyType,'Property type',100),description:text(input.description,'Description'),
    policies:text(input.policies,'Policies'),cover:image(input.cover),gallery:list(input.gallery,'Gallery',500).map(image),videos:list(input.videos||[],'Videos').map(image),amenities:list(input.amenities,'Amenities',100).map(a=>text(a,'Amenity',100))};
  const name=text(input.name,'Property name',200),address=text(input.address,'Address',1000);
  const startingPrice=input.startingPrice==null||input.startingPrice===''?null:Number(input.startingPrice);
  if(startingPrice!==null&&(!Number.isFinite(startingPrice)||startingPrice<0))throw fail('Starting price must be a non-negative number.');
  site.startingPrice=startingPrice||null;
  if(input.galleryCategories!==undefined)site.galleryCategories=list(input.galleryCategories,'Gallery categories',100).map(g=>({name:text(g.name,'Gallery category',150),images:list(g.images,'Category photos',500).map(image)}));
  if(!name||(site.allowPayAtProperty&&!site.destination))throw fail('Enter the property name and add a destination before accepting online reservations.');
  const time=value=>{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))throw fail('Use a valid check-in/check-out time.');return value;};
  const taxRate=Number(input.taxRate);if(!Number.isFinite(taxRate)||taxRate<0||taxRate>100)throw fail('Tax must be between 0 and 100%.');
  if(site.published&&!site.cover)throw fail('Add a cover before publishing.');
  if(site.published&&site.allowPayAtProperty&&(!site.description||!site.policies))throw fail('Add a description and property policies before accepting online reservations.');
  return {name,address,taxRate,checkInTime:time(input.checkInTime),checkOutTime:time(input.checkOutTime),site};
}
export function cleanDestinationName(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').slice(0, 80);
}

export function destinationCatalogue(settings, hotels = []) {
  const map = new Map();
  const add = (value) => {
    const name = cleanDestinationName(value);
    const key = normalizePlace(name);
    if (key && !map.has(key)) map.set(key, name);
  };
  for (const row of [...(settings?.published?.destinations || []), ...(settings?.draft?.destinations || [])]) add(row?.name);
  for (const hotel of hotels) add(hotel?.site?.destination || hotel?.city);
  return [...map.values()].sort((a, b) => a.localeCompare(b));
}

export function destinationEntry(name) {
  const clean = cleanDestinationName(name);
  return { name: clean, caption: '', image: destinationImage(clean) };
}

export function validatePackage(input) {
  const result={slug:slug(input.slug),title:text(input.title,'Title',200),destination:text(input.destination,'Destination',200),duration:text(input.duration,'Duration',100),
    price:Number(input.price),image:image(input.image),description:text(input.description,'Description'),published:input.published===true,
    itinerary:list(input.itinerary,'Itinerary').map(s=>text(s,'Itinerary day')),inclusions:list(input.inclusions,'Inclusions').map(s=>text(s,'Inclusion',500))};
  if(!result.title||!result.destination||!Number.isFinite(result.price)||result.price<=0)throw fail('Add a title, destination and positive trip price.');
  if(result.published&&(!result.image||!result.description))throw fail('Add a trip image and description before publishing.');
  return result;
}
