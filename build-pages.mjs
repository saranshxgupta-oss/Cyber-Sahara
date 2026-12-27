import { mkdirSync, copyFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

// Build a separate keyless client. Never copy server routes or environment files.
const dir = '.pages-build';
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
const client=(source.slice(0,start)+'const json = {mode:"synthetic", ...prepare(validateCase(data)), activity:[]};\n      '+source.slice(end))
.replace('  emptyCase,','  emptyCase, prepare, validateCase,')
.replace('disabled={example&&id!=="synthetic"}','disabled={id!=="synthetic"}')
.replace('No report is filed. Screenshots require a live mode.','Public demo · Fictional data only. Live AI and screenshots are shown in the video.');
if(!client.includes('disabled={id!=="synthetic"}')||client.includes('/api/workflow')) throw Error('Check public mode');
writeFileSync(file,client);
writeFileSync(dir+'/next.config.mjs',"export default {output:'export',basePath:'/Cyber-Sahara',trailingSlash:true};");
execFileSync(process.execPath,[resolve('node_modules/next/dist/bin/next'),'build','--webpack'],{cwd:dir,stdio:'inherit'});
writeFileSync(dir+'/out/.nojekyll','');
