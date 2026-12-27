export type CaseData = { description: string; amount: string; date: string; time: string; bank: string; method: string; reference: string; recipient: string; additional: string };
export const fields: (keyof CaseData)[] = ['description','amount','date','time','bank','method','reference','recipient','additional'];
export const emptyCase: CaseData = { description:'', amount:'', date:'', time:'', bank:'', method:'', reference:'', recipient:'', additional:'' };
export const guidance = [
  { title:'National Cyber Crime Reporting Portal', url:'https://cybercrime.gov.in/', detail:'Report financial cyber fraud via the national portal and call 1930 promptly.' },
  { title:'RBI: financial cyber fraud advisory', url:'https://rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=57244', detail:'Contact your bank through its official channels and safeguard banking credentials.' },
];
function row(input: unknown): CaseData {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Case details must be an object.');
  const obj = input as Record<string, unknown>; const result = {...emptyCase};
  for (const field of fields) { const value = obj[field]; if (value !== undefined && typeof value !== 'string') throw new Error(`Invalid ${field}.`); result[field] = (value as string || '').trim().slice(0, 5000); }
  return result;
}
function inspectRow(c: CaseData) {
  const required: [keyof CaseData,string][] = [['description','What happened'],['amount','Transaction amount'],['date','Transaction date'],['time','Transaction time'],['bank','Bank or payment provider'],['method','Payment method'],['reference','Transaction reference'],['recipient','Recipient details']];
  const missing = required.filter(([key]) => !c[key]).map(([, label]) => label);
  const conflicts: string[] = [];
  const patterns={
    amount:/(?:₹|\bINR|\bRs\.?)\s*(\d[\d,]*(?:\.\d{1,2})?)/gi,
    date:/\b(\d{4}-\d\d-\d\d|\d{1,2}[/-]\d{1,2}[/-]\d{4})\b/g,
    reference:/\b(?:ref(?:erence)?|utr|rrn|transaction id)(?:\s+(?:no\.?|number|id))?[\s:#=-]+([\w-]+)/gi,
    recipient:/\b(?:recipient|beneficiary|payee|paid to|sent to)(?:\s+is)?[\s:=-]+([^\n,;]+?)(?=\s+(?:on|via|for|ref|utr|at|using|from|inr)\b|[.]?(?:\n|$)|[,;])/gi
  };
  for(const key of Object.keys(patterns) as (keyof typeof patterns)[]){
    const values=[c[key],...Array.from((c.description+'\n'+c.additional).matchAll(patterns[key]),m=>m[1])].filter(Boolean);
    const unique=new Map(values.map(v=>[normal(key,v),v]));
    if(unique.size>1) conflicts.push('Check '+key+' — '+[...unique.values()].join(' vs '));
  }
  return { missing, conflicts };
}
const responsePlan=[ 'Call 1930 promptly to report suspected financial cyber fraud.', 'Contact your bank or payment provider using its official app or trusted number; ask them to secure the account and record the report.', 'Report through the National Cyber Crime Reporting Portal. Keep the acknowledgement and follow official instructions.', 'Preserve relevant transaction records and communications; redact passwords, OTPs, PINs and CVVs.', 'Confirm missing or conflicting details before submitting your complaint.' ];
export type ToolLog = { name:string; outcome:string };
export function executeTool(name:string, args:unknown, current:Incident): { result:unknown; caseData:Incident } {
  switch(name) {
    case 'evaluate_case': return {result:{caseRecord:current, timeline:prepare(current).timeline},caseData:current};
    case 'identify_gaps': return {result:assess(current),caseData:current};
    case 'retrieve_official_guidance': return {result:guidance,caseData:current};
    case 'prepare_response': return {result:prepare(current),caseData:current};
    case 'update_case': {
      if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Invalid update.');
      const updates = (args as {updates?:unknown}).updates;
      if (!updates || typeof updates !== 'object' || Array.isArray(updates)) throw new Error('Updates must be an object.');
      const index=((args as {payment?:number}).payment??1)-1;
      const rows=[current,...current.transactions??[]];
      if(!Number.isInteger(index)||!rows[index]) throw Error('Unknown payment');
      const next={...rows[index]}; const notes:string[]=[];
      for (const [key,value] of Object.entries(updates)) {
        if (!fields.includes(key as keyof CaseData) || typeof value !== 'string' || !value.trim()) {notes.push(`Ignored invalid field: ${key}`); continue;}
        const field=key as keyof CaseData;
        if (next[field] && normal(field,next[field]) !== normal(field,value)) { notes.push(`Conflict in ${field}: existing value retained; proposed value: ${value.trim().slice(0,500)}`); continue; }
        if(next[field]) continue;
        const candidate=field==='date'?normal(field,value):value.trim();
        if((field==='date'&&!/^\d{4}-\d{2}-\d{2}$/.test(candidate))||(field==='time'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(candidate))){
          notes.push('Ignored ambiguous '+field+': '+candidate); continue;
        }
        next[field]=candidate.slice(0,5000); notes.push(`Updated ${field}`);
      }
      const updated=index===0?next:{...current,transactions:current.transactions?.map((r,i)=>i===index-1?next:r)};
      return {result:{notes,payment:index+1,caseRecord:updated},caseData:updated};
    }
    default: throw new Error(`Unknown tool: ${name}`);
  }
}


export type Incident = CaseData & { transactions?: CaseData[]; events?: {date:string; time:string; event:string}[] };
export function validateCase(input:unknown):Incident {
  const first=row(input);
  const {transactions=[],events=[]}=input as Incident;
  if(!Array.isArray(transactions)||transactions.length>9||!Array.isArray(events)||events.length>20)
    throw Error('Use at most ten payments and twenty other events.');
  return {...first,transactions:transactions.map(row),events:events.map(item=>{
    const {date,time}=row(item);
    if(typeof item.event!=='string'||!item.event.trim()) throw Error('Describe each timeline event or remove it.');
    return {date,time,event:item.event.trim().slice(0,500)};
  })};
}
function normal(key:string, raw:string){
  const value=raw.trim().toLowerCase().replace(/\s+/g,' ');
  if(key==='amount') return value.replace(/^(?:inr|rs\.?|₹)\s*/,'').replace(/,/g,'').replace(/\.00?$/,'');
  if(key==='date') return value.replace(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/,(_,d,m,y)=>[y,m.padStart(2,'0'),d.padStart(2,'0')].join('-'));
  return value;
}
export function assess(c:Incident){
  const missing:string[]=[],conflicts:string[]=[];
  const seen=new Map<string,number>();
  [c,...c.transactions??[]].forEach((payment,i)=>{
    const prefix=c.transactions?.length?'Payment '+(i+1)+' — ':'';
    const report=inspectRow(payment);
    missing.push(...report.missing.filter(x=>!i||x!=='What happened').map(x=>prefix+x));
    conflicts.push(...report.conflicts.map(x=>prefix+x));
    const id=normal('reference',payment.reference);
    if(id && seen.has(id)) conflicts.push('Payments '+seen.get(id)+' and '+(i+1)+' share reference '+payment.reference+'. Check for a duplicate.');
    else if(id) seen.set(id,i+1);
  });
  return {missing,conflicts};
}
export function prepare(c:Incident){
  const payments=[c,...c.transactions??[]];
  const timeline=[...payments.map((p,i)=>({date:p.date,time:p.time,event:'Payment '+(i+1)+' — '+([p.amount,p.method,p.recipient,p.reference,p.description].filter(Boolean).join(' · ')||'Details unknown')})),...c.events??[]]
    .sort((a,b)=>(a.date||'9999-99-99').localeCompare(b.date||'9999-99-99') || (a.time||'99').localeCompare(b.time||'99'))
    .map(({date,time,event})=>({when:date?date+' '+(time||'(time unknown)'):time?'Date unknown, '+time:'Time unknown',event}));
  const report=assess(c);
  const details=payments.map((p,i)=>'Payment '+(i+1)+'\n'+([
    ['What happened',p.description],['Amount (INR)',p.amount],['Date',p.date],['Time',p.time],
    ['Bank / provider',p.bank],['Payment method',p.method],['Transaction reference',p.reference],
    ['Recipient',p.recipient],['Additional information',p.additional]
  ].filter(([,v])=>v).map(([k,v])=>k+': '+v).join('\n') || 'Unknown payment details')).join('\n\n');
  const complaint=['To the Cyber Crime authorities,','I wish to report suspected financial cyber fraud.',details,
    c.events?.length?'Timeline\n'+timeline.map(t=>t.when+' — '+t.event).join('\n'):'',
    report.conflicts.length?'To verify\n'+report.conflicts.join('\n'):'',
    'Please investigate and advise on the next steps.','Name and contact details: [Add directly to the official complaint]'].filter(Boolean).join('\n\n');
  return {caseRecord:c,...report,timeline,complaint,plan:responsePlan,sources:guidance};
}
