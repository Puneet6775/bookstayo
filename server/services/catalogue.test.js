import test from 'node:test';
import assert from 'node:assert/strict';
import {AMENITY_OPTIONS,matchesPlace,normalizePlace,normalizeAmenity} from '../../shared/catalogue.mjs';
import {validateProperty} from './websiteContent.js';
test('destination matching supports city aliases, names and addresses',()=>{
 assert.equal(normalizePlace(' Nanital '),'nainital');
 assert.equal(matchesPlace({destination:'Nainital'},'Nanital'),true);
 assert.equal(matchesPlace({destination:'Jim Corbett'},'Corbett'),true);
 assert.equal(matchesPlace({destination:'Mussoorie',name:'Hunters Lodge'},'hunters'),true);
 assert.equal(matchesPlace({destination:'Mussoorie'},'Goa'),false);
 assert.equal(normalizeAmenity('Free WiFi'),'Wi-Fi');
 assert.equal(normalizeAmenity('Swimming Pool'),'Pool');
 assert.ok(AMENITY_OPTIONS.includes('Wi-Fi') && AMENITY_OPTIONS.includes('Breakfast') && new Set(AMENITY_OPTIONS).size===AMENITY_OPTIONS.length);
});
test('enquiry-only catalogues can preserve large real galleries while booking requires terms',()=>{
 const input={name:'Captured Lodge',address:'Mussoorie',slug:'captured-lodge',destination:'Mussoorie',propertyType:'Hotel',description:'',policies:'',cover:'/photo.jpg',gallery:Array.from({length:213},(_,i)=>`/photos/${i}.jpg`),amenities:[],published:true,allowPayAtProperty:false,taxRate:12,checkInTime:'14:00',checkOutTime:'11:00',galleryCategories:[{name:'Exterior',images:['/photo.jpg']}]};
 assert.equal(validateProperty(input).site.gallery.length,213);
 assert.equal(validateProperty(input).site.galleryCategories[0].name,'Exterior');
 assert.equal(validateProperty({...input,destination:'',address:''}).site.published,true,'An enquiry-only property remains editable when the source omitted its address');
 assert.throws(()=>validateProperty({...input,allowPayAtProperty:true}),/policies/);
});
