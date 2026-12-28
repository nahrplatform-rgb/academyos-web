// Actual Next handler, session and signed RPC gateway with synthetic providers.
import assert from 'node:assert/strict';
import {stagingApiFixture} from '../verification/staging-api-fixture.mjs';
const {POST,NextRequest,state,sealInvitation,close}=await stagingApiFixture('guardians', {module:'@/lib/guardian-delivery',exportName:'dispatchGuardian'});
const previous={APP_ENV:process.env.APP_ENV,ONBOARDING_PROOF_KEY:process.env.ONBOARDING_PROOF_KEY,GUARDIAN_STAGING_RECIPIENTS:process.env.GUARDIAN_STAGING_RECIPIENTS};
try{
 process.env.APP_ENV='staging';process.env.ONBOARDING_PROOF_KEY='a'.repeat(64);
 const send=(body,headers={})=>POST(new NextRequest('https://staging.academy.nahr.dev/api/guardians',{method:'POST',headers:{origin:'https://staging.academy.nahr.dev','content-type':'application/json',...headers},body:JSON.stringify(body)}));
 function reset(results){state.results=results;state.budgets=[];state.provider=state.rpc=state.dispatch=0;}
 const academy='00000000-0000-4000-8000-000000000001',op='00000000-0000-4000-8000-000000000002';
 const create={action:'appoint',academy,player:op,invitation:op,op,email:'guardian@example.invalid',confirmed:true};
 const setVisibility={action:'set-visibility',academy,link:op,op,training_enabled:true,development_enabled:false};
 const cases=[{action:'owner-list',academy,player:op},{action:'links',academy},{action:'review'},{action:'accept',op},{action:'reconcile-accept',op},{action:'operation',academy,op},create,setVisibility,{action:'end',academy,invitation:op,op,version:2,reason:'Test'},{action:'revoke',academy,invitation:op,op,version:1,reason:'Test'},{action:'retry',academy,invitation:op,op,version:1}];
 const exchangeCookie={cookie:'g3_invitation='+sealInvitation(op,'b'.repeat(64),process.env.ONBOARDING_PROOF_KEY)};
 process.env.GUARDIAN_STAGING_RECIPIENTS=create.email;
 for(const body of cases)for(const result of [{success:false},{success:true,reason:'timeout'},'unavailable']){
  reset([result]);const handoff=['review','accept','reconcile-accept'].includes(body.action);const r=await send(body,handoff?exchangeCookie:{});assert.equal(r.status,result==='unavailable'?503:429);assert.equal(state.rpc+state.provider+state.dispatch,0);assert.equal(r.headers.get('cache-control'),'no-store');
  const write=!['owner-list','links','review'].includes(body.action);assert.deepEqual(state.budgets,[{prefix:handoff?(write?'onboarding-entry-write':'onboarding-entry-read'):(write?'onboarding-write':'onboarding-read'),limit:write?10:handoff?60:120}]);
 }
 delete process.env.GUARDIAN_STAGING_RECIPIENTS;
 reset([]);let r=await send(cases[0]);assert.equal(r.status,200);assert.equal(state.rpc,1);
 reset([]);r=await send(create);assert.equal(r.status,403);assert.equal(state.rpc,0);assert.equal(state.dispatch,0);
 process.env.GUARDIAN_STAGING_RECIPIENTS='guardian@example.invalid';reset([]);r=await send(create);assert.equal(r.status,200);assert.equal(state.rpc,1);assert.equal(state.dispatch,1);
 reset([]);r=await send(setVisibility);assert.equal(r.status,200);assert.equal(state.rpc,1);assert.equal(state.dispatch,0);
 assert.deepEqual(state.lastRpc,{name:'g3_set_visibility_v1',args:{a:academy,op,link:op,training_enabled:true,development_enabled:false}});
 for(const body of [{...create,role:'owner'},{...create,confirmed:false},{...create,email:'x'.repeat(9000)},{...setVisibility,training_enabled:'yes'}]){reset([]);r=await send(body);assert.ok([413,422].includes(r.status));assert.equal(state.rpc,0);}
 reset([]);r=await send({action:'accept',op});assert.equal(r.status,422);assert.equal(state.provider,0);assert.equal(state.rpc,0);
 reset([]);r=await POST(new NextRequest('https://staging.academy.nahr.dev/api/guardians',{method:'POST',headers:{origin:'https://attacker.example','content-type':'application/json'},body:JSON.stringify(cases[0])}));assert.equal(r.status,403);assert.equal(state.rpc,0);
 console.log(JSON.stringify({guardianApi:'passed',budgetFailures:33,invalidBodies:4,setVisibilityRouting:true,crossOriginDenied:true,scope:'actual route and gateway; synthetic providers'}));
}finally{
 for(const [name,value] of Object.entries(previous))if(value===undefined)delete process.env[name];else process.env[name]=value;
 await close();
}
