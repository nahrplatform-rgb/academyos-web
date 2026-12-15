// Actual Next handler, session and signed RPC gateway with synthetic providers.
import assert from 'node:assert/strict';
import {stagingApiFixture} from '../verification/staging-api-fixture.mjs';
const {POST,NextRequest,state,close}=await stagingApiFixture('guardian-training');
const previous={APP_ENV:process.env.APP_ENV,ONBOARDING_PROOF_KEY:process.env.ONBOARDING_PROOF_KEY};
try{
 process.env.APP_ENV='staging';process.env.ONBOARDING_PROOF_KEY='a'.repeat(64);
 const send=body=>POST(new NextRequest('https://staging.academy.nahr.dev/api/guardian-training',{method:'POST',headers:{origin:'https://staging.academy.nahr.dev','content-type':'application/json'},body:JSON.stringify(body)}));
 function reset(results){state.results=results;state.budgets=[];state.provider=state.rpc=state.dispatch=0;}
 const academy='00000000-0000-4000-8000-000000000001',op='00000000-0000-4000-8000-000000000002';
 const change={action:'schedule',academy,link:op,from:'2026-11-01'};
 const cases=[{action:'links',academy},change,{action:'detail',academy,link:op,event:op}];
 for(const body of cases)for(const result of [{success:false},{success:true,reason:'timeout'},'unavailable']){
  reset([result]);const r=await send(body);assert.equal(r.status,result==='unavailable'?503:429);assert.equal(state.rpc,0);assert.equal(r.headers.get('cache-control'),'no-store');
  assert.deepEqual(state.budgets,[{prefix:'onboarding-read',limit:120}]);
 }
 reset([]);let r=await send(cases[0]);assert.equal(r.status,200);assert.equal(state.rpc,1);
 for(const body of [{...change,role:'owner'},{...change,from:'2026-02-30'},{...change,unexpected:'x'.repeat(9000)}]){reset([]);r=await send(body);assert.ok([413,422].includes(r.status));assert.equal(state.rpc,0);}
 reset([]);r=await POST(new NextRequest('https://staging.academy.nahr.dev/api/guardian-training',{method:'POST',headers:{origin:'https://attacker.example','content-type':'application/json'},body:JSON.stringify(cases[0])}));assert.equal(r.status,403);assert.equal(state.rpc,0);
 state.response={oversized:'x'.repeat(33000)};reset([]);r=await send(cases[0]);assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'unavailable'});
 console.log(JSON.stringify({guardianTrainingApi:'passed',budgetFailures:9,invalidBodies:3,crossOriginDenied:true,scope:'actual route and gateway; synthetic providers'}));
}finally{
 for(const [name,value] of Object.entries(previous))if(value===undefined)delete process.env[name];else process.env[name]=value;
 await close();
}
