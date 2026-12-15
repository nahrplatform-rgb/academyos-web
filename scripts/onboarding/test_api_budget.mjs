// Actual Next handler, session and signed RPC gateway with synthetic providers.
import assert from 'node:assert/strict';
import {stagingApiFixture} from '../verification/staging-api-fixture.mjs';
const {POST,NextRequest,state,sealInvitation,close}=await stagingApiFixture('onboarding', {module:'@/lib/onboarding-delivery',exportName:'dispatchInvitation'});
const previous={APP_ENV:process.env.APP_ENV,ONBOARDING_PROOF_KEY:process.env.ONBOARDING_PROOF_KEY};
try{
 process.env.APP_ENV='staging';process.env.ONBOARDING_PROOF_KEY='a'.repeat(64);
 const send=(body,headers={})=>POST(new NextRequest('https://staging.academy.nahr.dev/api/onboarding',{method:'POST',headers:{origin:'https://staging.academy.nahr.dev','content-type':'application/json',...headers},body:JSON.stringify(body)}));
 function reset(results){state.results=results;state.budgets=[];state.provider=state.rpc=state.dispatch=0;}
 const academy='00000000-0000-4000-8000-000000000001',op='00000000-0000-4000-8000-000000000002';
 const handoff={cookie:'m1_invitation='+sealInvitation(academy,'b'.repeat(64),process.env.ONBOARDING_PROOF_KEY)};
 const operations=[{action:'review'},{action:'accept',op},{action:'setup',academy},
  {action:'save',academy,op,version:0,step:'branch',fields:{name:'Synthetic branch'}},
  {action:'create',invitation:academy,email:'synthetic@example.invalid',op,name:'Synthetic academy'}];
 for(const body of operations)for(const result of [{success:false},{success:true,reason:'timeout'}]){
  reset([result]);const {action}=body;const invitation=['review','accept'].includes(action);const r=await send(body,invitation?handoff:{});assert.equal(r.status,429);assert.deepEqual(await r.json(),{error:'limited'});assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(state.provider+state.rpc+state.dispatch,0);
  assert.deepEqual(state.budgets,[{prefix:({review:'onboarding-entry-read',accept:'onboarding-entry-write',setup:'onboarding-read'})[action]??'onboarding-write',limit:action==='review'?60:action==='setup'?120:10}]);
 }
 reset(['unavailable']);let r=await send({action:'review'},handoff);assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'unavailable'});assert.equal(state.provider+state.rpc+state.dispatch,0);
 for(const results of [[{success:false}],[{success:true},{success:false}],[{success:true,reason:'timeout'}]]){
  reset(results);r=await send({action:'exchange',invitation:'00000000-0000-4000-8000-000000000001',token:'b'.repeat(64)});assert.equal(r.status,429);assert.equal(r.headers.has('set-cookie'),false);assert.equal(state.provider+state.rpc+state.dispatch,0);
  assert.equal(state.budgets[0].prefix,'exchange-network');if(results.length===2)assert.equal(state.budgets[1].prefix,'exchange-global');
 }
 // Positive control: adapters are wired; an allowed setup actually reaches RPC.
 reset([{success:true}]);r=await send({action:'setup',academy:'00000000-0000-4000-8000-000000000001'});assert.equal(r.status,200);assert.equal(state.rpc,1);
 reset([]);r=await send({action:'review'},handoff);
 assert.equal(r.status,200);assert.equal(state.provider,1);assert.equal(state.rpc,1);
 assert.deepEqual(state.budgets,[{prefix:'onboarding-entry-read',limit:60},{prefix:'onboarding-read',limit:120}]);
 console.log(JSON.stringify({apiBudget:'passed',cases:15,providerCallsOnDeniedEntry:0,cookieOnDeniedExchange:false,scope:'actual route; synthetic limiter/session/provider adapters'}));
}finally{
 for(const [name,value] of Object.entries(previous))if(value===undefined)delete process.env[name];else process.env[name]=value;
 await close();
}
