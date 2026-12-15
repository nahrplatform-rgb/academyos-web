// Actual Next handler, session and signed RPC gateway with synthetic providers.
import assert from 'node:assert/strict';
import {stagingApiFixture} from '../verification/staging-api-fixture.mjs';
const {POST,NextRequest,state,close}=await stagingApiFixture('publication');
const previous={APP_ENV:process.env.APP_ENV,ONBOARDING_PROOF_KEY:process.env.ONBOARDING_PROOF_KEY};
try{
 process.env.APP_ENV='staging';process.env.ONBOARDING_PROOF_KEY='a'.repeat(64);
 const send=body=>POST(new NextRequest('https://staging.academy.nahr.dev/api/publication',{method:'POST',headers:{origin:'https://staging.academy.nahr.dev','content-type':'application/json'},body:JSON.stringify(body)}));
 function reset(results){state.results=results;state.budgets=[];state.provider=state.rpc=state.dispatch=0;}
 const academy='00000000-0000-4000-8000-000000000001',op='00000000-0000-4000-8000-000000000002';
 const change={action:'change',academy,job:op,version:1,act:'prepare',op};
 const cases=[{action:'context',academy,program:op},{action:'dates',academy,program:op},{action:'jobs',academy,program:op},{action:'read',academy,job:op},{action:'create',academy,program:op,op,kind:'publish',from:'2026-11-01',to:'2027-01-31',weekdays:[0,2,4]},change,{action:'reconcile',academy,op},{action:'schedule',academy},{action:'roster',academy,event:op}];
 for(const body of cases)for(const result of [{success:false},{success:true,reason:'timeout'},'unavailable']){
  reset([result]);const r=await send(body);assert.equal(r.status,result==='unavailable'?503:429);assert.equal(state.rpc,0);assert.equal(r.headers.get('cache-control'),'no-store');
  const write=['create','change','reconcile'].includes(body.action);assert.deepEqual(state.budgets,[{prefix:write?'onboarding-write':'onboarding-read',limit:write?10:120}]);
 }
 reset([]);let r=await send(cases[0]);assert.equal(r.status,200);assert.equal(state.rpc,1);
 for(const body of [{...cases[4],role:'owner'},{...cases[4],weekdays:[0,0]},{...cases[4],unexpected:'x'.repeat(9000)}]){reset([]);r=await send(body);assert.ok([413,422].includes(r.status));assert.equal(state.rpc,0);}
 reset([]);r=await POST(new NextRequest('https://staging.academy.nahr.dev/api/publication',{method:'POST',headers:{origin:'https://attacker.example','content-type':'application/json'},body:JSON.stringify(cases[0])}));assert.equal(r.status,403);assert.equal(state.rpc,0);
 console.log(JSON.stringify({publicationApi:'passed',budgetFailures:27,invalidBodies:3,crossOriginDenied:true,scope:'actual route and gateway; synthetic providers'}));
}finally{
 for(const [name,value] of Object.entries(previous))if(value===undefined)delete process.env[name];else process.env[name]=value;
 await close();
}
