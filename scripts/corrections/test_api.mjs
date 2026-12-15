// Actual Next handler, session and signed RPC gateway with synthetic providers.
import assert from 'node:assert/strict';
import {stagingApiFixture} from '../verification/staging-api-fixture.mjs';
const {POST,NextRequest,state,close}=await stagingApiFixture('attendance');
const previous={APP_ENV:process.env.APP_ENV,ONBOARDING_PROOF_KEY:process.env.ONBOARDING_PROOF_KEY};
try{
 process.env.APP_ENV='staging';process.env.ONBOARDING_PROOF_KEY='a'.repeat(64);
 const send=body=>POST(new NextRequest('https://staging.academy.nahr.dev/api/attendance',{method:'POST',headers:{origin:'https://staging.academy.nahr.dev','content-type':'application/json'},body:JSON.stringify(body)}));
 function reset(results){state.results=results;state.budgets=[];state.provider=state.rpc=state.dispatch=0;}
 const academy='00000000-0000-4000-8000-000000000001',op='00000000-0000-4000-8000-000000000002';
 const change={action:'mark',academy,event:op,player:op,status:'present',version:0,reason:null,captured_at:'2026-10-28T12:00:00.000Z',op};
 const cases=[{action:'correction_list',academy,event:null,scope:'all'},{action:'correction_context',academy,event:op,player:op},{action:'correction_detail',academy,event:op,request:op},{action:'correction_history',academy,event:op,request:op},{action:'correction_submit',academy,event:op,player:op,version:1,reason:'Fictional reason',op},{action:'correction_decide',academy,event:op,request:op,choice:'approved',reason:'Fictional decision',op},{action:'correction_reconcile',academy,event:op,op}];
 for(const body of cases)for(const result of [{success:false},{success:true,reason:'timeout'},'unavailable']){
  reset([result]);const r=await send(body);assert.equal(r.status,result==='unavailable'?503:429);assert.equal(state.rpc,0);assert.equal(r.headers.get('cache-control'),'no-store');
  const write=['correction_submit','correction_decide','correction_reconcile'].includes(body.action);assert.deepEqual(state.budgets,[{prefix:write?'onboarding-write':'onboarding-read',limit:write?10:120}]);
 }
 reset([]);let r=await send(cases[0]);assert.equal(r.status,200);assert.equal(state.rpc,1);
 for(const body of [{...change,role:'owner'},{...change,status:'late'},{...change,unexpected:'x'.repeat(9000)}]){reset([]);r=await send(body);assert.ok([413,422].includes(r.status));assert.equal(state.rpc,0);}
 reset([]);r=await POST(new NextRequest('https://staging.academy.nahr.dev/api/attendance',{method:'POST',headers:{origin:'https://attacker.example','content-type':'application/json'},body:JSON.stringify(cases[0])}));assert.equal(r.status,403);assert.equal(state.rpc,0);
 console.log(JSON.stringify({correctionApi:'passed',budgetFailures:21,invalidBodies:3,crossOriginDenied:true,scope:'actual route and gateway; synthetic providers'}));
}finally{
 for(const [name,value] of Object.entries(previous))if(value===undefined)delete process.env[name];else process.env[name]=value;
 await close();
}
