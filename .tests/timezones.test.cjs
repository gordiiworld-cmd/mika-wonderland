const {orderFrom}=require('../webhook/orders.js'),{questEmail}=require('../webhook/email.js'), assert=require('node:assert/strict');
const zones={"easterntimeutc0500":-5,"centraltimeutc0600":-6,"mountaintimeutc0700":-7,"pacifictimeutc0800":-8,"uklondonutc0000":0,"centraleuropeutc0100":1};
const calc=(date,tz)=> orderFrom({customer_details:{email:"test@example.com"},custom_fields:[{key:'queststartdateyyyymmdd',text:{value:date}},{key:'yourtimezone',dropdown:{value:tz}}]});
let tests=0;
for(const [tz,winter] of Object.entries(zones)){
 const [spring,fall]=winter<0?['2027-03-14','2027-11-07']:['2027-03-28','2027-10-31'];
 for (const date of [spring,fall,'2027-01-12','2027-07-11','2028-02-29','2026-12-31']) {
 const o=calc(date,tz);
 const expected=Date.parse(date+'T00:00:00Z')-(winter+Number(date===fall||date==='2027-07-11'))*3600000;
 assert.equal(Date.parse(o.startsAt),expected);
 assert.equal((Date.parse(o.expiresAt)-expected)/3600000,date===spring?71:date===fall?73:72);
 const message=questEmail('purchase',o);assert.equal(message.text.match(/12:00 AM/g).length,2);tests++;
 }
}
assert.throws(()=>calc('2027-02-29','uklondonutc0000'));
assert.throws(()=>calc('2027-03-05','unknown'));
console.log('PASS',tests,'checkout date ranges + malformed date and unknown zone rejection');
