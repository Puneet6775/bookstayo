import test from 'node:test';
import assert from 'node:assert/strict';
import { shapeInventory,stayWindow,typeId,peakOccupancy } from './localInventory.js';
const hotel={hotelId:1,name:'Lodge',taxRate:12};
const room={hotelId:1,number:'101',type:'Deluxe',quantity:3,basePrice:4000,maxOcc:2};
const b=(start,end,quantity=1)=>({hotelId:1,roomType:'Deluxe',status:'EXPECTED',checkIn:start,checkOut:end,quantity,createdAt:'2026-01-01'});
test('local inventory counts every booking source and uses peak occupancy per night',()=>{
 const rows=[b('2099-01-01','2099-01-02',2),b('2099-01-02','2099-01-03',2)];
 const [result]=shapeInventory([hotel],[room],[],rows,{checkin:'2099-01-01',checkout:'2099-01-03'});
 assert.equal(result.available,1);assert.equal(peakOccupancy(rows),2);assert.equal(result.quantity,3);
});
test('room blocks and CRM sold-out controls stop public sales',()=>{
 assert.equal(shapeInventory([hotel],[{...room,status:'Maintenance'}],[],[],{checkin:'2099-01-01',checkout:'2099-01-02'})[0].available,0);
 const control={hotelId:1,roomType:'Deluxe',soldOut:true};
 assert.equal(shapeInventory([hotel],[room],[control],[],{checkin:'2099-01-01',checkout:'2099-01-02'})[0].available,0);
});
test('weekday/weekend rates price the whole stay and tax follows CRM settings',()=>{
 const [row]=shapeInventory([hotel],[room],[{hotelId:1,roomType:'Deluxe',weekdayRate:5000,weekendRate:7000}],[],{checkin:'2026-12-03',checkout:'2026-12-05'});
 assert.equal(row.staySubtotal,12000);assert.equal(row.basePrice,6000);assert.equal(row.totalPrice,6720);
});
test('room discounts apply to weekday/weekend stays before GST without changing stock',()=>{
 const [row]=shapeInventory([hotel],[room],[{hotelId:1,roomType:'Deluxe',weekdayRate:5000,weekendRate:7000,discountPercent:10}],[],{checkin:'2026-12-03',checkout:'2026-12-05'});
 assert.equal(row.nightlyBeforeDiscount,6000);assert.equal(row.basePrice,5400);assert.equal(row.staySubtotal,10800);assert.equal(row.taxAmount,648);assert.equal(row.available,3);
});
test('dates are real calendar dates and room type IDs are stable',()=>{
 assert.throws(()=>stayWindow({checkin:'2099-02-30',checkout:'2099-03-03'}),/valid dates/);
 assert.throws(()=>stayWindow({checkin:'2099-01-01',checkout:'2100-01-01'}),/60 nights/);
 assert.equal(typeId('Deluxe'),typeId('Deluxe'));assert.notEqual(typeId('Deluxe'),typeId('Suite'));
});

test('a manual availability counter cannot reopen rooms blocked for maintenance',()=>{
 const control={hotelId:1,roomType:'Deluxe',totalRooms:3,availableRooms:3,blockedRooms:0};
 const [row]=shapeInventory([hotel],[{...room,status:'Maintenance'}],[control],[],{checkin:'2099-01-01',checkout:'2099-01-02'});
 assert.equal(row.available,0);
});

test('a live payment hold blocks the room and an expired hold does not',()=>{
 const live={...b('2099-01-01','2099-01-02'),paymentStatus:'PENDING',holdExpiresAt:new Date(Date.now()+60000)};
 const expired={...b('2099-01-01','2099-01-02'),paymentStatus:'PENDING',holdExpiresAt:new Date(Date.now()-1000)};
 assert.equal(shapeInventory([hotel],[room],[],[live],{checkin:'2099-01-01',checkout:'2099-01-02'})[0].available,2);
 assert.equal(shapeInventory([hotel],[room],[],[expired],{checkin:'2099-01-01',checkout:'2099-01-02'})[0].available,3);
});
test('a scraped one-guest cap does not limit a room that still has stock',()=>{
 const scraped={...room,maxOcc:1,quantity:5,sourceData:{quickFacts:{'data-max-guests':'1'}}};
 const [row]=shapeInventory([hotel],[scraped],[],[],{checkin:'2099-01-01',checkout:'2099-01-02'});
 assert.equal(row.available,5);assert.equal(row.maxOcc,null);
 const [kept]=shapeInventory([hotel],[{...room,maxOcc:2}],[],[],{checkin:'2099-01-01',checkout:'2099-01-02'});
 assert.equal(kept.maxOcc,2);
});
test('a review flag does not hide rooms that are free on the selected dates',()=>{
 const [row]=shapeInventory([hotel],[{...room,sourceData:{importReviewPending:true}}],[],[],{checkin:'2099-01-01',checkout:'2099-01-02'});assert.equal(row.available,3);assert.equal(row.importReviewPending,true);assert.equal(row.booked,0,'Pending review must not inflate occupancy');
});
test('a known checkout frees the room, and dirty does not take it off sale',()=>{
 const dirty={...room,status:'Dirty',cleanliness:'Dirty',dirtyUnits:3};
 assert.equal(shapeInventory([hotel],[dirty],[],[],{checkin:'2099-01-02',checkout:'2099-01-03'})[0].available,3);
 const leaving={...room,quantity:1,status:'Occupied',cleanliness:'Dirty',dirtyUnits:1,currentOccupant:{checkOut:'2099-01-02'}};
 const stay={...b('2099-01-01','2099-01-02'),status:'CHECKED IN',roomNumber:'101'};
 assert.equal(shapeInventory([hotel],[leaving],[],[stay],{checkin:'2099-01-02',checkout:'2099-01-03'})[0].available,1);
 assert.equal(shapeInventory([hotel],[leaving],[],[stay],{checkin:'2099-01-01',checkout:'2099-01-02'})[0].available,0);
 assert.equal(shapeInventory([hotel],[{...room,status:'Blocked'}],[],[],{checkin:'2099-01-01',checkout:'2099-01-02'})[0].available,0);
});
