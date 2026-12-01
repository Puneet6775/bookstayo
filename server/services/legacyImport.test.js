import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLegacyPlan} from './legacyImport.js';
import {defaultWebsite} from '../../shared/websiteDefaults.mjs';
const hotel=(id,name,slug)=>({hotel:{hotel_id:id,name,slug,location_address:'Mussoorie, India'},room_types:[{option_value_id:12,name:'Garden room',price:4000,weekend_price:5000,quantity:2,rate_plans:[{name:'Breakfast',extra_price:500}],seasons:[{name:'Festival',price:7000}]}],gallery:[{category:'Woodbrick Cafe',images:['/photos/cafe.jpg']}]});
const input=()=>({api:{capturedAt:'2026-11-30T00:00:00Z',hotels:[hotel(1,'Imported Lodge','imported-lodge')],orders:[]},pages:[{url:'https://bookstayo.com/hotels/imported-lodge',kind:'hotel',slug:'imported-lodge',headings:[{tag:'h1',text:'Imported Lodge'}],description:'Real source description.',text:'Real source description.',images:[],backgroundImages:[],roomInputs:[{attributes:{value:'12','data-max-guests':'3'}}],metadata:{},videos:[]},{url:'https://bookstayo.com/destinations/mussoorie',kind:'destination',slug:'mussoorie',headings:[{tag:'h1',text:'Mussoorie'}],links:[],text:'Mussoorie',paragraphs:[],images:[]}],media:{assets:[{url:'https://bookstayo.com/photos/cafe.jpg',publicPath:'/imported/bookstayo/cafe.jpg'}]},contentDefaults:defaultWebsite});
test('migration maps media locally and retains room plans, seasonal rates and dining evidence',()=>{
 const plan=buildLegacyPlan(input());const p=plan.properties[0];assert.equal(p.destination,'Mussoorie');assert.equal(p.fields.site.cover,'/imported/bookstayo/cafe.jpg');assert.equal(p.fields.site.published,false);assert.equal(p.fields.site.allowPayAtProperty,false);assert.equal(p.rooms[0].maxOcc,3);assert.equal(p.rooms[0].sourceData.raw.rate_plans[0].extra_price,500);assert.equal(p.rooms[0].sourceData.raw.seasons[0].price,7000);assert.equal(plan.summary.diningVenues,1);
});
test('migration preserves a conflicting CRM hotel ID and reuses matching existing hotels',()=>{
 let data=input();data.existingHotels=[{hotelId:1,name:'An unrelated existing hotel',site:{}}];let plan=buildLegacyPlan(data);assert.equal(plan.properties[0].hotelId,100001);
 data.existingHotels=[{hotelId:7,name:'Imported Lodge',site:{}}];plan=buildLegacyPlan(data);assert.equal(plan.properties[0].hotelId,7);assert.equal(plan.properties[0].existing,true);
});
test('capture never invents room rates or published policy text and does not mutate CMS defaults',()=>{
 const data=input();data.api.hotels[0].room_types[0].price=0;data.pages.push({url:'https://bookstayo.com/page/terms-and-conditions',kind:'policy',slug:'terms-and-conditions',headings:[{tag:'h1',text:'Terms'}],text:'Terms',images:[]});const before=JSON.stringify(defaultWebsite);const plan=buildLegacyPlan(data);assert.equal(plan.properties[0].rooms[0].basePrice,0);assert.equal(plan.summary.unpricedRoomTypes,1);assert.ok(plan.issues.some(i=>i.page?.includes('terms-and-conditions')));assert.equal(JSON.stringify(defaultWebsite),before);
});
