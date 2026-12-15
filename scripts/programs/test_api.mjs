// Actual Next handler, session and signed RPC gateway with synthetic providers.
import assert from 'node:assert/strict';
import {stagingApiFixture} from '../verification/staging-api-fixture.mjs';
const {POST,NextRequest,state,close}=await stagingApiFixture('programs');
const previous={APP_ENV:process.env.APP_ENV,ONBOARDING_PROOF_KEY:process.env.ONBOARDING_PROOF_KEY};
try{
 process.env.APP_ENV='staging';process.env.ONBOARDING_PROOF_KEY='a'.repeat(64);
 const send=body=>POST(new NextRequest('https://staging.academy.nahr.dev/api/programs',{method:'POST',headers:{origin:'https://staging.academy.nahr.dev','content-type':'application/json'},body:JSON.stringify(body)}));
 function reset(results){state.results=results;state.budgets=[];state.provider=state.rpc=state.dispatch=0;}
 const academy='00000000-0000-4000-8000-000000000001',op='00000000-0000-4000-8000-000000000002';
 const definition={name:'Demo',from:'2026-11-01',to:'2027-01-31',rules:[{day:0,start:'17:00',end:'18:00'}]};
 const cases=[{action:'list',academy},{action:'preview',academy,definition,context:3,window:0},{action:'read',academy,program:op,window:0},{action:'create',academy,definition,context:3,op,receipt:{through:3,digest:'a'.repeat(64),signature:'b'.repeat(64)}},{action:'step',academy,program:op,version:1,step:'prepare'},{action:'reconcile',academy,op},{action:'dates',academy,from:'2026-11-01'}];
 for(const body of cases)for(const result of [{success:false},{success:true,reason:'timeout'},'unavailable']){
  reset([result]);const r=await send(body);assert.equal(r.status,result==='unavailable'?503:429);assert.equal(state.rpc,0);assert.equal(r.headers.get('cache-control'),'no-store');
  const write=['create','step','reconcile'].includes(body.action);assert.deepEqual(state.budgets,[{prefix:write?'onboarding-write':'onboarding-read',limit:write?10:120}]);
 }
 reset([]);let r=await send(cases[0]);assert.equal(r.status,200);assert.equal(state.rpc,1);
 for(const body of [{...cases[3],role:'owner'},{...cases[3],definition:{...definition,rules:[{day:0,start:'23:00',end:'01:00'}]}},{...cases[3],definition:{...definition,name:'x'.repeat(9000)}}]){reset([]);r=await send(body);assert.ok([413,422].includes(r.status));assert.equal(state.rpc,0);}
 reset([]);r=await POST(new NextRequest('https://staging.academy.nahr.dev/api/programs',{method:'POST',headers:{origin:'https://attacker.example','content-type':'application/json'},body:JSON.stringify(cases[0])}));assert.equal(r.status,403);assert.equal(state.rpc,0);
 console.log(JSON.stringify({programsApi:'passed',budgetFailures:21,invalidBodies:3,crossOriginDenied:true,scope:'actual route and gateway; synthetic providers'}));
}finally{
 for(const [name,value] of Object.entries(previous))if(value===undefined)delete process.env[name];else process.env[name]=value;
 await close();
}
