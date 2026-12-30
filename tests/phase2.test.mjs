import test from 'node:test';
import assert from 'node:assert/strict';
import {PAYMENT_LABELS,exportCsv} from '../src/lib/phase2.js';
test('OCR and driver reports never display as verified paid',()=>{
 for(const s of ['OCR_PASSED','DRIVER_CONFIRMED','SCREENSHOT_UPLOADED','PAID_PENDING_AUDIT'])assert.notEqual(PAYMENT_LABELS[s],PAYMENT_LABELS.VERIFIED_PAID);
 assert.equal(PAYMENT_LABELS.VERIFIED_PAID,'Verified paid');
});
test('financial CSV export neutralises formulas and quotes embedded data',async t=>{
 let captured,clicked=false;
 t.mock.method(URL,'createObjectURL',blob=>{captured=blob;return 'blob:test'});
 t.mock.method(URL,'revokeObjectURL',()=>{});
 const oldDocument=globalThis.document;
 globalThis.document={createElement:()=>({click(){clicked=true}})};
 t.after(()=>{globalThis.document=oldDocument});
 t.mock.method(globalThis,'setTimeout',fn=>{fn();return 0});
 exportCsv('test.csv',['Name','Amount'],[['=HYPERLINK("external")','10.00'],['  +cmd','0.01'],['A, B','20.00']]);
 assert(clicked);const csv=await captured.text();assert(csv.includes("'=HYPERLINK"));assert(csv.includes("'  +cmd"));assert(csv.includes('"A, B"'));
});
