import { mkdirSync, copyFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

// Build a separate keyless client. Never copy server routes or environment files.
const dir = '.next-phase3-public';
mkdirSync(dir, { recursive: true });
for (const file of ['package.json','tsconfig.json','postcss.config.mjs']) copyFileSync(file, dir+'/'+file);
for (const name of ['components','lib']) cpSync('src/'+name,dir+'/src/'+name,{recursive:true});
mkdirSync(dir+'/src/app',{recursive:true});
for (const name of ['globals.css','layout.tsx','page.tsx']) copyFileSync('src/app/'+name,dir+'/src/app/'+name);
const file=dir+'/src/components/Workflow.tsx';
const source=readFileSync(file,'utf8');
const start=source.indexOf('const response = await fetch("/api/workflow"');
const end=source.indexOf('setResult(json);',start);
if(start<0 || end<0) throw Error('Review workflow before exporting');
const client=(source.slice(0,start)+`
      let json: Result;
      if(mode==='synthetic'){
        json={mode:'synthetic', ...prepare(validateCase(data)), activity:[]};
      } else {
        if(mode!=='gemini') throw new Error('Choose Gemini or synthetic demo.');
        const response=await fetch('https://cyber-sahara-gemini.vercel.app/api/workflow',{
          method:'POST', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
          signal:AbortSignal.timeout(65000),
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({caseData:data,mode:'live',provider:'gemini',image:image||undefined})
        }).catch(()=>{throw new Error('Gemini could not be reached. Your details are still here. Choose synthetic demo to continue.');});
        if(response.status===429) throw new Error('Free quota reached. Choose synthetic demo or try again later.');
        if(!response.ok) throw new Error('Gemini is unavailable. Choose synthetic demo or try again later.');
        json=await response.json();
        if(json.mode!=='live'||json.provider!=='gemini'||!json.caseRecord||!Array.isArray(json.conflicts))
          throw new Error('Incomplete response. Please use synthetic demo.');
      }
      `+source.slice(end))
.replace('  emptyCase,','  emptyCase, prepare, validateCase,')
.replace('disabled={example&&id!=="synthetic"}','disabled={id==="openai"}')
.replace('May incur charges.', 'Unavailable in this demo.')
.replace('No report is filed. Screenshots require a live mode.', 'Fictional data only. Synthetic stays in your browser. Gemini uses free quota.')
.replace('Live mode sends your notes and any attached image to {provider}.','Your case and image go through Vercel to {provider}. Use fictional data only.');
if(!client.includes('disabled={id==="openai"}')||client.includes('fetch("/api/workflow"')) throw Error('Check public mode');
writeFileSync(file,client);
writeFileSync(dir+'/next.config.mjs',"export default {output:'export',basePath:'/Cyber-Sahara',trailingSlash:true};");
execFileSync(process.execPath,[resolve('node_modules/next/dist/bin/next'),'build','--webpack'],{cwd:dir,stdio:'inherit'});
writeFileSync(dir+'/out/.nojekyll','');
