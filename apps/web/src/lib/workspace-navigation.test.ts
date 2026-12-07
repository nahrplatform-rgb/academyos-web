import test from 'node:test';
import assert from 'node:assert/strict';
import { academyNavigationRole, platformNavigation, workspaceNavigation } from '../components/workspace-navigation';
import {ownerTodayReturnHint,ownerTodayTaskHint,ownerTodayTaskReturn,ownerSessionReturn,ownerSessionSourceSuffix} from './owner-session-navigation';
const academy='00000000-0000-4000-8000-000000000001',path=`/en/workspace/${academy}/calendar`;
test('canonical Owner menu preserves only a valid same-academy Calendar civil hint',()=>{
 const menu=(href:string)=>workspaceNavigation('en',academy,'owner',[{href,label:'Calendar',current:true}]);
 assert.equal(menu(path+'?anchor=2026-11-01&unknown=discard').find(x=>x.href.startsWith(path))?.href,path+'?anchor=2026-11-01');
 assert.equal(menu(path+'?anchor=2026-11-01').find(x=>x.current)?.href,path+'?anchor=2026-11-01');
 for(const href of [path+'?anchor=2026-02-30',path+'?anchor=2026-11-01&anchor=2026-11-02',path+'?return=https://foreign.invalid',path.replace(academy,'00000000-0000-4000-8000-000000000002')+'?anchor=2026-11-01','https://foreign.invalid'+path+'?anchor=2026-11-01']){
  assert.equal(menu(href).find(x=>x.href.startsWith(path))?.href,path);
 }
 for(const role of ['trainer','guardian'] as const){
  const links=workspaceNavigation('en',academy,role,[{href:path+'?anchor=2026-11-01',label:'Calendar'}]);
  assert.ok(links.every(x=>!x.href.includes('anchor=')&&!x.href.startsWith('https:')));
 }
});

test('attendance queue return is a bounded one-use focus hint and retains the ordinary dated path',()=>{
 const event='00000000-0000-4000-8000-000000000002';
 const source={returnTo:'home' as const,attendanceTask:event};
 assert.equal(ownerSessionSourceSuffix('#',source),`#return=home&attendance=${event}`);
 assert.equal(ownerSessionReturn('ar',academy,source)?.href,`/ar/workspace/${academy}/home#attendance-return=${event}`);
 assert.equal(ownerSessionSourceSuffix('?',source),'?return=home');
 assert.equal(ownerSessionReturn('en',academy,{returnTo:'calendar',attendanceTask:event})?.href,path);
 assert.equal(ownerTodayReturnHint(`#attendance-return=${event}`),`#attendance-return=${event}`);
 for(const fragment of ['',`#attendance-return=${event}&extra=1`,'#attendance-return=/platform','#attendance-return=invalid'])
  assert.equal(ownerTodayReturnHint(fragment),null);
 assert.equal(ownerSessionSourceSuffix('#',{returnTo:'home',attendanceTask:'/platform'}),'#return=home');
});

test('unfinished program return is a bounded one-use Today focus hint',()=>{
 const program='00000000-0000-4000-8000-000000000003';
 assert.equal(ownerTodayTaskHint('program',program),`#program-return=${program}`);
 assert.equal(ownerTodayReturnHint(`#program-return=${program}`),`#program-return=${program}`);
 assert.equal(ownerTodayTaskReturn('en',academy,'program',program)?.href,`/en/workspace/${academy}/home#program-return=${program}`);
 assert.equal(ownerTodayTaskHint('program','/platform'),null);
 assert.equal(ownerTodayReturnHint(`#program-return=${program}&extra=1`),null);
});


test('academy navigation stays scoped while a destination resolves its role', () => {
  for (const locale of ['en', 'ar']) {
    const base = `/${locale}/workspace/${academy}`;
    const role = (leaf: string, reported: Parameters<typeof academyNavigationRole>[3],
      previous: Parameters<typeof academyNavigationRole>[4]) =>
      academyNavigationRole(base + leaf, locale, academy, reported, previous);

    assert.equal(role('/trainer/calendar', 'owner', 'owner'), 'trainer');
    assert.equal(role('/guardian/billing', 'trainer', 'trainer'), 'guardian');
    assert.equal(role('/trainer-compensation', null, 'trainer'), 'owner');
    assert.equal(role('/attendance/scan', null, 'trainer'), 'trainer');
    assert.equal(role('/attendance/settings', null, 'trainer'), 'owner');
    assert.equal(role('/development', null, 'trainer'), 'trainer');
    assert.equal(role('/attendance/corrections', 'workspace', 'trainer'), 'workspace');
    assert.equal(role('/gallery', null, null), 'workspace');
    assert.equal(role('/class-media/event', null, 'owner'), 'owner');
    assert.equal(role('/class-media/event', null, 'trainer'), 'workspace');
    assert.equal(role('', null, 'owner'), 'owner');
    assert.equal(role('', 'owner', null), 'owner');
    assert.equal(role('', 'workspace', 'owner'), 'workspace');
    assert.equal(role('', null, 'trainer'), 'workspace');
    assert.equal(academyNavigationRole(base + '2/trainer/calendar', locale, academy, null, 'owner'), 'workspace');
  }
});

test('Platform admission and billing use the same bilingual navigation across routes', () => {
  for (const locale of ['en', 'ar']) {
    const base = `/${locale}/platform`;
    const urls = [base, base + '/commerce'];
    const menus = urls.map(href => platformNavigation(locale, href));
    for (const [index, menu] of menus.entries()) {
      assert.deepEqual(menu.map(item => item.href), urls);
      assert.deepEqual(menu.filter(item => item.current).map(item => item.href), [urls[index]]);
    }
    assert.deepEqual(menus[0].map(item => item.label), menus[1].map(item => item.label));
  }
});

test('Gallery remains in the same position while an enabled academy changes pages', () => {
  const base = `/en/workspace/${academy}`;
  const gallery = base + '/gallery';
  const home = workspaceNavigation('en', academy, 'owner', [{ href: base + '/home', label: '', current: true }], undefined, true);
  const galleryPage = workspaceNavigation('en', academy, 'owner', [{ href: gallery, label: '', current: true }], undefined, true);
  assert.deepEqual(home.map(item => item.href), galleryPage.map(item => item.href));
  assert.deepEqual(galleryPage.filter(item => item.current).map(item => item.href), [gallery]);
  assert.ok(!workspaceNavigation('en', academy, 'owner', [], undefined, false).some(item => item.href === gallery));
});
