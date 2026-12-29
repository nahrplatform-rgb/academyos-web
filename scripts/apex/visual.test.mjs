import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {pair,differences,verify} from './visual.mjs';

const image = (width,color)=>sharp({create:{width,height:2,channels:3,background:color}}).png().toBuffer();
test('native dimensions, count changes and reject mismatched viewports',async()=>{
  const a=await image(2,'#111'), b=await image(2,'#eee'), c=await image(1,'#eee');
  assert.equal((await sharp(await pair(a,b)).metadata()).width,16);
  assert.equal((await differences(a,a)).changedPixels,0);
  assert.equal((await differences(a,b)).changedPixels,4);
  await assert.rejects(pair(a,c));
  await assert.rejects(differences(a,c));
});
test('reject stale signatures, missing outputs, wrong browser and damaged evidence',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'apex-receipt-'));
  try{
    const artifacts={};
    for(const name of ['review.json','en.png']){
      await writeFile(join(dir,name),'synthetic');
      artifacts[name]=createHash('sha256').update('synthetic').digest('hex');
    }
    await writeFile(join(dir,'receipt.json'),JSON.stringify({engine:'chromium',signature:'v1',artifacts}));
    await verify(dir,'chromium','v1',['en.png']);
    await assert.rejects(verify(dir,'firefox','v1',['en.png']));
    await assert.rejects(verify(dir,'chromium','v2',['en.png']));
    await assert.rejects(verify(dir,'chromium','v1',['en.png','ar.png']));
    await writeFile(join(dir,'en.png'),'edited');
    await assert.rejects(verify(dir,'chromium','v1',['en.png']));
  }finally{await rm(dir,{recursive:true,force:true});}
});
