import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../src/app/api/workflow/route.ts';

const request = (body: unknown) => new Request('http://localhost/api/workflow', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
const live = {mode:'live',caseData:{description:'Fictional payment'}};
async function withProvider(fn:()=>Promise<void>, mock: typeof fetch) {
  const key=process.env.OPENAI_API_KEY; const fetchBefore=globalThis.fetch;
  process.env.OPENAI_API_KEY='test-key'; globalThis.fetch=mock;
  try { await fn(); } finally { globalThis.fetch=fetchBefore; if(key===undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY=key; }
}
test('malformed requests return 400 rather than server errors',async()=>{
  for (const req of [new Request('http://localhost/api/workflow',{method:'POST',body:'{'}),request(null),request({mode:'synthetic',caseData:{amount:42}}),request({mode:'unexpected',caseData:{}})]) {
    const response=await POST(req); assert.equal(response.status,400); assert.ok((await response.json()).error);
  }
});
test('missing key reports unavailable without calling provider',async()=>{
  const key=process.env.OPENAI_API_KEY; delete process.env.OPENAI_API_KEY;
  try {const response=await POST(request(live)); assert.equal(response.status,503); assert.match((await response.json()).error,/not configured/);} finally {if(key!==undefined)process.env.OPENAI_API_KEY=key;}
});
test('invalid screenshot is rejected before provider is called',async()=>{
  let called=false;
  await withProvider(async()=>{const response=await POST(request({...live,image:'data:image/gif;base64,AAAA'})); assert.equal(response.status,400); assert.match((await response.json()).error,/Image must/); assert.equal(called,false);},async()=>{called=true; throw Error('unexpected');});
});
test('provider HTTP, malformed response and network failures are surfaced',async()=>{
  for(const [mock,pattern] of [
    [async()=>new Response('',{status:429}),/HTTP 429/],
    [async()=>Response.json({choices:[]}),/invalid response/],
    [async()=>{throw new Error('network unavailable');},/network unavailable/],
  ] as [typeof fetch,RegExp][]) {
    await withProvider(async()=>{const response=await POST(request(live)); assert.equal(response.status,500); assert.match((await response.json()).error,pattern);},mock);
  }
});
test('tool failures are logged and returned to the model before completion',async()=>{
  let calls=0;
  await withProvider(async()=>{const response=await POST(request(live)); assert.equal(response.status,200); const body=await response.json(); assert.equal(body.mode,'live'); assert.equal(body.activity.length,1); assert.match(body.activity[0].outcome,/Unknown tool/); assert.equal(body.summary,'Review the case.');},async(_url,init)=>{
    calls++; if(calls===1) return Response.json({choices:[{message:{role:'assistant',tool_calls:[{id:'call-1',type:'function',function:{name:'not_a_tool',arguments:'{}'}}]}}]});
    const sent=JSON.parse(String(init?.body)); assert.match(sent.messages.at(-1).content,/Unknown tool/); return Response.json({choices:[{message:{role:'assistant',content:'Review the case.'}}]});
  });
  assert.equal(calls,2);
});
test('runaway tool loops stop with a clear failure',async()=>{
  let calls=0; await withProvider(async()=>{const response=await POST(request(live)); assert.equal(response.status,500); assert.match((await response.json()).error,/tool-call limit/);},async()=>{calls++;return Response.json({choices:[{message:{role:'assistant',tool_calls:[{id:String(calls),type:'function',function:{name:'identify_gaps',arguments:'{}'}}]}}]});}); assert.equal(calls,8);
});
test('mock provider receives the screenshot and tool results and returns updated case',async()=>{
  const screenshot='data:image/png;base64,iVBORw0KGgo=';
  let calls=0;
  await withProvider(async()=>{
    const response=await POST(request({...live,image:screenshot}));
    assert.equal(response.status,200);
    const body=await response.json();
    assert.equal(body.mode,'live');
    assert.equal(body.caseRecord.reference,'TEST-123');
    assert.equal(body.activity[0].name,'update_case');
    assert.match(body.activity[0].outcome,/Updated reference/);
    assert.match(body.summary,/unverified/);
  },async(_url,init)=>{
    calls++;
    const sent=JSON.parse(String(init?.body));
    if(calls===1) {
      assert.equal(sent.messages[1].content[1].image_url.url,screenshot);
      assert.ok(sent.tools.some((tool:{function:{name:string}})=>tool.function.name==='update_case'));
      return Response.json({choices:[{message:{role:'assistant',tool_calls:[{id:'call-image',type:'function',function:{name:'update_case',arguments:JSON.stringify({updates:{reference:'TEST-123'}})}}]}}]});
    }
    assert.equal(sent.messages.at(-1).tool_call_id,'call-image');
    assert.match(sent.messages.at(-1).content,/Updated reference/);
    return Response.json({choices:[{message:{role:'assistant',content:'Image observation is unverified.'}}]});
  });
  assert.equal(calls,2);
});

test('Gemini needs its own key and never falls back to OpenAI',async()=>{
  const before=process.env.GEMINI_API_KEY; const openai=process.env.OPENAI_API_KEY; const oldFetch=globalThis.fetch;
  delete process.env.GEMINI_API_KEY; process.env.OPENAI_API_KEY='openai-test'; let called=false;
  globalThis.fetch=async()=>{called=true; throw Error('unexpected');};
  try {const response=await POST(request({...live,provider:'gemini'})); assert.equal(response.status,503); assert.match((await response.json()).error,/GEMINI_API_KEY/); assert.equal(called,false);}
  finally {if(before===undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY=before; if(openai===undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY=openai; globalThis.fetch=oldFetch;}
});
test('Gemini compatibility endpoint sends image and retains model tool-call metadata',async()=>{
  const before=process.env.GEMINI_API_KEY; const modelBefore=process.env.GEMINI_MODEL; const oldFetch=globalThis.fetch; let calls=0;
  process.env.GEMINI_API_KEY='gemini-test'; delete process.env.GEMINI_MODEL;
  globalThis.fetch=async(url,init)=>{
    calls++; assert.equal(String(url),'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer gemini-test');
    const body=JSON.parse(String(init?.body)); assert.equal(body.model,'gemini-3.5-flash-lite');
    if(calls===1) {assert.equal(body.messages[1].content[1].image_url.url,'data:image/png;base64,AAAA'); assert.ok(body.tools.some((t:{function:{name:string}})=>t.function.name==='update_case')); return Response.json({choices:[{message:{role:'assistant',tool_calls:[{id:'gem-call',type:'function',function:{name:'update_case',arguments:'{"updates":{"reference":"TEST-42"}}'},extra_content:{google:{thought_signature:'opaque'}}}]}}]});}
    assert.equal(body.messages[2].tool_calls[0].extra_content.google.thought_signature,'opaque'); assert.equal(body.messages.at(-1).tool_call_id,'gem-call'); assert.match(body.messages.at(-1).content,/Updated reference/);
    return Response.json({choices:[{message:{role:'assistant',content:'Unverified image observation.'}}]});
  };
  try {const response=await POST(request({...live,provider:'gemini',image:'data:image/png;base64,AAAA'})); assert.equal(response.status,200); const result=await response.json(); assert.equal(result.provider,'gemini'); assert.equal(result.caseRecord.reference,'TEST-42'); assert.equal(result.activity[0].name,'update_case'); assert.match(result.summary,/Unverified/); assert.equal(calls,2);}
  finally {globalThis.fetch=oldFetch; if(before===undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY=before; if(modelBefore===undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL=modelBefore;}
});
test('Gemini quota error is reported without switching provider',async()=>{
 const before=process.env.GEMINI_API_KEY; const oldFetch=globalThis.fetch; process.env.GEMINI_API_KEY='gemini-test'; let calls=0;
 globalThis.fetch=async()=>{calls++; return new Response('',{status:429});};
 try {const response=await POST(request({...live,provider:'gemini'})); assert.equal(response.status,500); assert.match((await response.json()).error,/quota or rate limit/); assert.equal(calls,1);}
 finally {globalThis.fetch=oldFetch; if(before===undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY=before;}
});
test('unknown provider is rejected',async()=>{const response=await POST(request({...live,provider:'unknown'})); assert.equal(response.status,400);});

test('AI differences reach review and complaint without overwriting user input',async()=>{
 let n=0;
 await withProvider(async()=>{
   const response=await POST(request({...live,caseData:{recipient:'Demo',transactions:[{reference:'ABC'}]}}));
   const result=await response.json();
   assert.equal(result.caseRecord.transactions[0].reference,'ABC');
   assert.match(result.conflicts[0],/Payment 2.*XYZ/);
   assert.match(result.complaint,/XYZ/);
 },async()=>Response.json({choices:[{message:n++?{role:'assistant',content:'Review differences'}:{
   role:'assistant',tool_calls:[{id:'test',type:'function',function:{name:'update_case',arguments:JSON.stringify({payment:2,updates:{reference:'XYZ'}})}}]
 }}]}));
});
