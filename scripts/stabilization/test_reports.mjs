// Real route, Next request/response and report calculations. No network or session.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {build} from 'esbuild';
const root = resolve(import.meta.dirname, '../..');
const require = createRequire(import.meta.url);
const {NextRequest} = require('next/server');
const origin = 'http://localhost:3000';
const mocks = new Map([
  ['@/lib/config', 'export const STAGING_AUTH_ORIGINS=["'+origin+'"]'],
  ['@/lib/onboarding-gateway', 'export class GatewayError extends Error {}'],
  ['@/lib/onboarding-server', 'export class JourneyError extends Error {}; export const onboardingSession=async()=>({client:{}});export const rpc=(_,name,args)=>fixture(name,args)'],
]);
const bundle = await build({
  absWorkingDir:root,entryPoints:['apps/web/src/app/api/reports/route.ts'],
  tsconfig:'apps/web/tsconfig.json',platform:'node',format:'cjs',write:false,
  bundle:true,external:['next/server'],plugins:[{name:'isolated', setup(b){
    b.onResolve({filter:/.*/},({path})=>mocks.has(path)?{path,namespace:'mock'}:undefined);
    b.onLoad({filter:/.*/,namespace:'mock'},({path})=>({contents:mocks.get(path)}));
  }}],
});
let players=1, direct=1, payerCount=1, pages=1, inconsistent=false;
function page(count, after_id) {
  const start=Number(after_id??0);
  return {more:start+25<count,items:Array.from({length:Math.min(25,count-start)},(_,i)=>({
    id:String(start+i+1),name:'Family',account:true,
  }))};
}
function fixture(name,args) {
  switch(name) {
    case 'x15_owner_home_v1': return {context:{timezone:'Africa/Cairo'},as_of:'2026-12-10T22:15:00Z'};
    case 'f21_players_v1': return page(players,args.after_id);
    case 'f21_payers_v1': return page(payerCount,args.after_id);
    case 'f21_statement_v1': {
      const n=Number(args.after_seq??0)+1;
      return {snapshot:inconsistent?String(n):'9',next:n<pages?String(n):null,
        totals:{due:5000,unapplied:0,net:5000},items:n===1?[
          {id:'old',kind:'bill',amount:5000,date:'2026-12-01',due:'2026-12-02'},
          {id:'paid',kind:'allocation',bill:'old',amount:5000,date:'2026-12-02'},
          {id:'open',kind:'bill',amount:5000,date:'2026-12-02',due:'2026-12-11'},
          {id:'r',kind:'receipt',amount:5000,date:'2026-12-02'},
        ]:[]};
    }
    case 'b21_direct_report_v1': return Array.from({length:direct},(_,i)=>({
      player_id:String(i+1),name:'Direct',balance:2000,oldest:'2026-12-10',
      billed:10000,received:9000,credited:500,refunded:1500,lifetime:9000,
    }));
    default: throw Error(name);
  }
}
const mod={exports:{}};
new Function('module','require','fixture',bundle.outputFiles[0].text)(mod,require,fixture);
process.env.APP_ENV='staging';
const request=(action='export_csv')=>mod.exports.POST(new NextRequest(origin+'/api/reports',{
  method:'POST',headers:{origin,'Content-Type':'application/json'},
  body:JSON.stringify({academy:'11111111-1111-4111-8111-111111111111',action,locale:'en',
    reportId:'family_billing',preset:'custom',from:'2026-12-01',to:'2026-12-31'}),
}));
const {data}=await (await request('report_detail')).json();
assert.equal(data.status,'ok');
const s=data.summary;
assert.deepEqual([s.periodBilledMinor,s.periodReceiptsMinor,s.periodCreditsMinor,s.periodRefundsMinor,s.totalDueMinor,s.overdueAccounts],
  [20000,14000,500,1500,7000,1]);
assert.deepEqual(data.rows.map(r=>r.overdue),[false,true]);
const csv=await request();
assert.equal(csv.status,200);
assert.match(await csv.text(),/Direct,.*,1500,/);
for (const [p,d,c,n,status] of [[120,0,1,1,200],[121,0,1,1,409],[1,121,1,1,409],
  [1,0,120,1,200],[1,0,121,1,409],[1,0,1,20,200],[1,0,1,21,409]]) {
  players=p;direct=d;payerCount=c;pages=n;
  assert.equal((await request()).status,status,JSON.stringify([p,d,c,n]));
}
inconsistent=true;
assert.equal((await request()).status,503);
console.log('PASS mixed billing, Cairo midnight, allocation, credit/refund, CSV and cap boundaries, changed snapshot');
