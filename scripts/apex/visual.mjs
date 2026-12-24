// Synthetic local evidence only. No browser profiles, traces or raw DOM exports.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, mkdir, writeFile, mkdtemp, readdir} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {createRequire} from 'node:module';
import sharp from 'sharp';
import {webSourceSnapshot} from '../verification/web-build.mjs';

export const root = resolve(import.meta.dirname,'../..');
export const output = join(root,'design/apex-reference/runs/platform-audit');
const hash = value => createHash('sha256').update(value).digest('hex');
const require = createRequire(import.meta.url);
export const reference = 'design/apex-reference/local-pack/apex-complete/commercial.html';

export async function inputs(engine, version) {
  const sources = await webSourceSnapshot(root);
  for (const dir of ['scripts','supabase/migrations','supabase/tests']) {
    for (const name of (await readdir(join(root,dir),{recursive:true})).sort()) {
      if (!name.split('/').some(part=>part.startsWith('.')) && /\.(mjs|py|sql|js|ts|tsx|css|json)$/.test(name)) sources[join(dir,name)] = hash(await readFile(join(root,dir,name)));
    }
  }
  for (const path of [reference,'docs/07-handoff/apex-phase-0.sha256',
      'docs/03-design/apex-signature/experience/fidelity.csv']) {
    sources[path] = hash(await readFile(join(root,path)));
  }
  assert.ok((await readFile(join(root,'docs/07-handoff/apex-phase-0.sha256'),'utf8'))
    .split('\n').includes(sources[reference]+'  '+reference),'Commercial reference differs');
  return hash(JSON.stringify({sources,engine,version,node:process.version,platform:process.platform,
    arch:process.arch,axe:require('axe-core/package.json').version, sharp:sharp.versions}));
}

export async function audit(page) {
  const axe = await readFile(require.resolve('axe-core/axe.min.js'),'utf8');
  // Inject into a disposable page through Playwright without changing product CSP.
  await page.evaluate(axe);
  const accessibility = await page.evaluate(async () => {
    const result = await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
    // Numeric DOM positions locate findings without exporting text, attribute values or identifiers.
    const summary = list => list.map(({id,impact,nodes})=>({
      id,impact,count:nodes.length,locations:nodes.slice(0,12).map(node=>{
        if(typeof node.target[0]!=='string') return 'manual';
        let el=document.querySelector(node.target[0]);
        if(!el) return 'manual';
        const parts=[];
        while(el?.parentElement){
          parts.unshift(el.localName+':nth-child('+([...el.parentElement.children].indexOf(el)+1)+')');
          el=el.parentElement;
        }
        return parts.join('>');
      })
    }));
    return {violations:summary(result.violations),manual:summary(result.incomplete)};
  });
  const layout = await page.evaluate(()=>{
    const visible = el=>el.getClientRects().length && getComputedStyle(el).visibility==='visible';
    const elements = [...document.querySelectorAll('body *')].filter(visible);
    const controls = elements.filter(el=>el.matches('a[href],button,input,select,textarea,[role=button]'));
    const labels = elements.filter(el=>el.matches('h1,h2,h3,td,th,label,button'));
    const text = labels.map(el=>el.innerText.trim());
    const styles = prop => [...new Set(labels.map(el=>getComputedStyle(el)[prop]))].sort();
    return {
      arabicLatinCandidates:document.querySelector('.app-scene')?.getAttribute('dir')==='rtl' ?
        text.filter(s=>/^[A-Za-z][A-Za-z ]{4,}$/.test(s)).length:null,
      isoDateCandidates:text.filter(s=>/\b\d{4}-\d{2}-\d{2}\b/.test(s)).length,
      disabledWithoutHint:controls.filter(el=>el.disabled && !el.hasAttribute('aria-describedby') && !el.title).length,
      overflow: Math.max(0,document.documentElement.scrollWidth-innerWidth),
      clippedLabels:labels.filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+2 && getComputedStyle(el).overflowX==='hidden').length,
      smallTargets:controls.filter(el=>{const r=el.getBoundingClientRect();return r.width<24||r.height<24;}).length,
      nestedCards:document.querySelectorAll('.card .card,[data-card] [data-card]').length,
      technicalLabels:labels.filter(el=>/\b[a-z]+_[a-z]+\.[a-z_]+/.test(el.innerText)).length,
      fontSizes:styles('fontSize'), ink:styles('color'), radii:styles('borderRadius')
    };
  });
  return {layout, accessibility};
}

export async function pair(original,current) {
  const a=await sharp(original).metadata(), b=await sharp(current).metadata();
  assert.equal(a.width,b.width,'Viewport width mismatch');
  assert.equal(a.height,b.height,'Viewport height mismatch');
  return sharp({create:{width:2*a.width+12,height:a.height,channels:3,background:'#8793a6'}})
    .composite([{input:original,left:0,top:0},{input:current,left:a.width+12,top:0}]).png().toBuffer();
}

export async function differences(before,after) {
  const raw = buf=>sharp(buf).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  const a=await raw(before), b=await raw(after);
  assert.equal(a.info.width,b.info.width);
  assert.equal(a.info.height,b.info.height);
  let changed=0;
  for(let i=0;i<a.data.length;i+=3){
    if([0,1,2].some(n=>Math.abs(a.data[i+n]-b.data[i+n])>12)) changed++;
  }
  return {changedPixels:changed,pixels:a.info.width*a.info.height};
}

export async function save(engine,signature,report,images) {
  await mkdir(output,{recursive:true,mode:0o700});
  const dir=await mkdtemp(join(output,engine+'-'));
  const artifacts={};
  for(const [name,data] of Object.entries({...images,'review.json':JSON.stringify(report,null,2)})){
    assert.match(name,/^[\w-]+\.(png|json)$/);
    await writeFile(join(dir,name),data,{flag:'wx',mode:0o600});
    artifacts[name]=hash(data);
  }
  await writeFile(join(dir,'receipt.json'),JSON.stringify({engine,signature,artifacts},null,2),{flag:'wx',mode:0o600});
  return dir;
}

export async function verify(dir,engine,signature,required) {
  const r=JSON.parse(await readFile(join(dir,'receipt.json'),'utf8'));
  assert.equal(r.engine,engine);
  assert.equal(r.signature,signature,'Source, fixture or browser changed');
  assert.deepEqual(Object.keys(r.artifacts).sort(),[...required,'review.json'].sort());
  for (const name of Object.keys(r.artifacts)) {
    assert.match(name,/^[\w-]+\.(png|json)$/);
    assert.equal(hash(await readFile(join(dir,name))),r.artifacts[name],'Artifact changed: '+name);
  }
}
