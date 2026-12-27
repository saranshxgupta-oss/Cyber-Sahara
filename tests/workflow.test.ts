import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyCase, validateCase, assess, prepare, executeTool } from '../src/lib/incidents/workflow.ts';
test('empty case keeps unknown facts visible and includes urgent steps',()=>{const r=prepare({...emptyCase}); assert.ok(r.missing.includes('Transaction amount')); assert.match(r.complaint,/Unknown/); assert.match(r.plan[0],/1930/); assert.equal(r.timeline[0].when,'Time unknown');});
test('corrections update the record and checklist',()=>{const c=validateCase({...emptyCase,amount:'2500',description:'UPI payment',date:'2026-01-01'}); assert.ok(!assess(c).missing.includes('Transaction amount')); assert.match(prepare({...c,amount:'3000'}).complaint,/3000/);});
test('conflicting amounts remain visible',()=>{const c=validateCase({...emptyCase,amount:'2500',description:'I paid ₹3,000'}); assert.ok(assess(c).conflicts.length); assert.match(prepare(c).complaint,/3,000/); assert.match(prepare(c).complaint,/2500/);});
test('tools execute and refuse overwrites, unknown names and invalid updates',()=>{const c=validateCase({...emptyCase,bank:'Bank A'}); const r=executeTool('update_case',{updates:{bank:'Bank B',reference:'abc'}},c); assert.equal(r.caseData.bank,'Bank A'); assert.equal(r.caseData.reference,'abc'); assert.match(JSON.stringify(r.result),/Conflict/); assert.throws(()=>executeTool('update_case',{},c)); assert.throws(()=>executeTool('missing',{},c)); assert.ok(executeTool('retrieve_official_guidance',{},c).result);});
test('malformed case rejected',()=>{assert.throws(()=>validateCase(null)); assert.throws(()=>validateCase({amount:42}));});

test('refund and investment payments stay separate with ordered reports and unknown dates last',()=>{
 const c=validateCase({description:'Refund ₹1,799',amount:'1799',date:'2026-12-14',transactions:[{amount:'12500',description:'Investment INR 12,500',date:'2026-12-11',reference:'B2'}],events:[{event:'Bank called'},{event:'Message received',date:'2026-12-12'}]});
 const r=prepare(c);
 assert.deepEqual(r.conflicts,[]);
 assert.match(r.timeline[0].event,/Payment 2/);
 assert.equal(r.timeline[1].event,'Message received');
 assert.equal(r.timeline.at(-1)?.event,'Bank called');
 assert.match(r.complaint,/B2/);
 assert.match(r.complaint,/Bank called/);
 assert.ok(r.missing.includes('Payment 2 — Recipient details'));
});
test('labelled contradictions resolve after correction without mixing payments',()=>{
 const c={...emptyCase,description:'Paid to Demo Shop on 14/12/2026, UTR: ABC123',recipient:'Other',reference:'XYZ',date:'2026-12-15'};
 assert.equal(assess(c).conflicts.length,3);
 assert.deepEqual(assess({...c,recipient:'demo shop',reference:'abc123',date:'2026-12-14'}).conflicts,[]);
});
test('targeted tool edits and duplicate references',()=>{
 const c=validateCase({reference:'ABC',transactions:[{reference:'abc'}]});
 assert.match(assess(c).conflicts[0],/share reference/);
 const r=executeTool('update_case',{payment:2,updates:{amount:'500',reference:'other'}},c);
 assert.equal(r.caseData.transactions?.[0].amount,'500');
 assert.equal(r.caseData.transactions?.[0].reference,'abc');
 assert.equal(r.caseData.amount,'');
 assert.throws(()=>executeTool('update_case',{payment:3,updates:{}},c));
 assert.throws(()=>validateCase({events:[{event:''}]}));
 assert.throws(()=>validateCase({transactions:[null]}));
});
