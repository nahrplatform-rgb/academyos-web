import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, '../..');
const database = 'https://snpphkenmvmhpjstbeul.supabase.co';
const subject = 'user_synthetic';

export async function stagingApiFixture(route, delivery) {
  const modules = {
    state: `export const state={results:[],budgets:[],provider:0,rpc:0,dispatch:0};`,
    clerk: `import {state} from 'test:state';
      export async function auth(){return {userId:'${subject}',getToken:async()=> 'fictional-token'};}
      export async function clerkClient(){return {users:{getUser:async id=>{
        state.provider++;
        return {id,emailAddresses:[{emailAddress:'synthetic@example.invalid',verification:{status:'verified'}}]};
      }}};}`,
    limiter: `import {state} from 'test:state';
      export const stagingRedis=()=>({});
      export const rateLimitSubject=()=> 'synthetic-hash';
      export const rateLimitAllowed=result=>result.success&&result.reason!=='timeout';
      export const stagingLimiter=(_redis,prefix,limit)=>({limit:async()=>{
        state.budgets.push({prefix,limit});
        const result=state.results.shift();
        if(result==='unavailable')throw new Error('synthetic outage');
        return result??{success:true};
      }});`,
    serverOnly: '',
    delivery: delivery ? `import {state} from 'test:state';
      export async function ${delivery.exportName}(){state.dispatch++;}` : '',
  };
  const compiled = await build({
    stdin: {contents: `export {POST} from './apps/web/src/app/api/${route}/route.ts';
      export {sealInvitation} from './apps/web/src/lib/invitation-cookie';
      export {state} from 'test:state';
      export {NextRequest} from 'next/server';`, resolveDir: root},
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    packages: 'external',
    plugins: [{name: 'staging-api-fixture', setup(builder) {
      builder.onResolve({filter: /^test:state$/}, () => ({path: 'state', namespace: 'fixture'}));
      builder.onResolve({filter: /^@clerk\/nextjs\/server$/}, () => ({path: 'clerk', namespace: 'fixture'}));
      builder.onResolve({filter: /^(\.\/rate-limit|@\/lib\/rate-limit)$/}, () => ({path: 'limiter', namespace: 'fixture'}));
      builder.onResolve({filter: /^server-only$/}, () => ({path: 'serverOnly', namespace: 'fixture'}));
      builder.onResolve({filter: /^(next\/server|@supabase\/supabase-js|sharp)$/}, ({path}) => ({path: require.resolve(path), external: true}));
      if (delivery) {
        builder.onResolve({filter: /^@\/lib\/[a-z-]+-delivery$/}, ({path}) =>
          path === delivery.module ? {path: 'delivery', namespace: 'fixture'} : undefined);
      }
      builder.onLoad({filter: /.*/, namespace: 'fixture'}, ({path}) => ({contents: modules[path], loader: 'js'}));
    }}],
  });
  const temp = await mkdtemp(join(tmpdir(), 'academyos-api-budget-'));
  const file = join(temp, 'route.mjs');
  const realFetch = globalThis.fetch;
  const config = {
    NEXT_PUBLIC_SUPABASE_URL: database,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'synthetic-publishable-key',
  };
  const previous = Object.fromEntries(Object.keys(config).map(key => [key, process.env[key]]));
  const close = async () => {
    globalThis.fetch = realFetch;
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(temp, {recursive: true, force: true});
  };
  try {
    await writeFile(file, compiled.outputFiles[0].text);
    const runtime = await import(pathToFileURL(file));
    Object.assign(process.env, config);
    globalThis.fetch = async (input, init) => {
      const url = new URL(String(input));
      assert.equal(url.origin, database);
      assert.match(url.pathname, /^\/rest\/v1\/rpc\/[a-z0-9_]+$/);
      assert.equal(url.search, '');
      assert.equal(init.method, 'POST');
      assert.equal(init.cache, 'no-store');
      const proof = JSON.parse(new Headers(init.headers).get('x-academyos-gateway'));
      assert.equal(proof.subject, subject);
      assert.equal(proof.target, `POST:/rpc/${url.pathname.split('/').at(-1)}`);
      runtime.state.rpc++;
      runtime.state.lastRpc = {name: url.pathname.split('/').at(-1), args: JSON.parse(init.body)};
      return Response.json(runtime.state.response ?? {synthetic: true});
    };
    return {...runtime, close};
  } catch (error) {
    await close();
    throw error;
  }
}
