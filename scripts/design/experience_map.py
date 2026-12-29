"""Generate offline AcademyOS review documents from allowlisted project sources."""
import argparse, csv, hashlib, html, json, os, re, subprocess, sys, tempfile
from pathlib import Path
sys.dont_write_bytecode = True
from build_master_plan import source_inventory

root = Path(__file__).resolve().parents[2]
os.chdir(root)
design = Path('docs/03-design')
sig = design/'apex-signature'
delivery = Path('docs/06-delivery')
review = Path('design/app-experience-review')
out = Path('design/experience-map')
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true')
args = parser.parse_args()

def read(p):
    return json.loads(Path(p).read_text())

def rows(p):
    with p.open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))

def index(p, field='screen_id'):
    data = rows(p)
    result = {r[field]: r for r in data}
    if len(data) != len(result):
        raise ValueError(f'Duplicate IDs in {p}')
    return result

def digest(data):
    return hashlib.sha256(data).hexdigest()

def fields(r, names):
    return ' · '.join(r[k].strip() for k in names.split() if r[k].strip())

def fingerprint():
    return digest(json.dumps(source_inventory()['files'], sort_keys=True).encode())

sha = fingerprint()
head = subprocess.check_output(['git','rev-parse','HEAD'], text=True).strip()
screens = index(delivery/'app-implementation-screen-matrix.csv')
groups = index(sig/'experience/screens.csv')
refs = index(sig/'experience/fidelity.csv')
links = index(sig/'signature-screen-crosswalk.csv','id')
if not screens.keys() == refs.keys() == groups.keys() == links.keys():
    raise ValueError('Screen maps disagree')
actions = rows(delivery/'app-implementation-action-matrix.csv')
loading = index(design/'screen-data-loading-matrix.csv','matrix_id')
reg = read('docs/07-handoff/evidence/apex-reconciliation.json')
manifest = read(review/'manifest.json')
drift = [p for p,h in manifest['inputs'].items() if not Path(p).is_file() or digest(Path(p).read_bytes()) != h]
app = Path('apps/web/src/app')
pages = sorted(app.rglob('page.tsx'))
api = sorted(app.rglob('route.ts'))
files = sorted(str(p) for p in Path('apps/web/src').rglob('*.tsx') if not p.is_symlink())
syntax = json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('map-elements.cjs'))],
                      input=json.dumps(files), text=True))
elements = syntax['result']

def dependencies(page):
    seen = set()
    pending = [str(page)]
    while pending:
        item = pending.pop()
        if item not in seen:
            seen.add(item)
            pending.extend(syntax['edges'].get(item, []))
    return sorted(seen & elements.keys())

def status(key):
    r = reg.get(key, {})
    label = r.get('status','unmapped')
    if label == 'verified':
        p = Path(r.get('evidence',''))
        if not p.is_file() or read(p).get('product_sha256') != sha:
            label = 'prior verification, recheck candidate'
    return label

def route(p):
    return '/' + str(p.parent.relative_to(app)).replace(os.sep,'/').strip('.')

def lines(items):
    return '\n'.join('- '+x for x in items)

intro = f"""# AcademyOS experience handoff

Source HEAD {head} · working product SHA256 {sha}
Review capture timestamp {manifest['generatedAt']}. Capture inputs changed since then: {len(drift)}. Treat prior captures as historical until freshness checks pass.
{lines(drift)}

Use screen IDs for coverage. Review real journeys in checkpoint order. Return the observed gap, target composition, interactions, role constraints, failure and return paths, and verification needed. Keep recommendations separate from observed facts. No authority to change permissions or approve release. This is a text inventory. Original HTML, screenshots, account data and runtime traces are excluded. Historical source links can differ from current routes. Source candidates do not prove visibility or execution. Register notes are scoped observations from earlier reviews.

{len(pages)} page templates · {len(api)} endpoints · {len(screens)} screen definitions · {len(actions)} action groups · {sum(map(len,elements.values()))} JSX candidates. Pages and screens overlap.
"""
supplement = read('design/apex-reference/dec22-contracts.json')
dec = supplement['screens']
if set(dec) - set(screens):
    raise ValueError('Reconcile removed December screen IDs')
intro += '''
The shared design system and real tasks govern. November and December examples are optional historical context. Use the live checkpoint for priority, beginning with the Academy Owner working day while open. Boundary examples and representative previews cannot certify a screen. Keep real role grants, authorized data and working flows. Exclude simulator links, placeholder records and implementation commentary from customer UI.
'''
parts = {}
deviations = read(sig/'experience/deviations.json')
if set(deviations)-set(screens):
    raise ValueError('Unknown deviation screen')
for key,s in screens.items():
    group = groups[key]
    relevant = [a for a in actions if key in re.findall(r'S\d+',a['screen_ids'])]
    body = [f"## {key} · {s['screen']} · {group['chapter']} · {status(key)}",
            'Original Apex reference — '+fields(refs[key],'reference_class module anchor original_scope'),
            'Pattern and workflows — '+fields(group,'primary_pattern related_workflows'),
            'Historical mapping — '+fields(links[key],'source view variant'),
            'Requirements — '+fields(s,'release_scope requirement_ids security_packet_ids policy_dependency'),
            'Components — '+fields(s,'shared_components_existing domain_components_proposed'),
            'Review note — '+reg.get(key,{}).get('notes','No scoped note'),
            'Correction review — '+deviations.get(key,'Compare rendered states with the reference. No specific deviation recorded.')]
    for a in relevant:
        body.append('Action contract — '+fields(a,'work_item_id journey_action_ids actor_context applicable_states acceptance_case_ids policy_dependency action_contract'))
    for k in re.findall(r'L\d+',s['loading_contract_ids']):
        if k in loading:
            body.append('Loading and recovery — '+fields(loading[k],'matrix_id first_useful_view refresh_trigger failure_and_recovery'))
    if key in dec:
        proposal = dec[key]
        body.append('December 22 · '+proposal['scope']+' · '+', '.join(proposal['journeys']))
        for name in ('composition','interactions','roles','failure','verify'):
            body.append(name.title()+' — '+proposal[name])
    else:
        body.append('Outside December snapshot. Review current task.')
    parts[key]='\n\n'.join(body)

routes = ['## Current routes and register state']
for p in pages:
    ids = [k for k,r in links.items() if str(p) in r['source']]
    match = supplement['routes'].get(route(p))
    mapped = 'outside snapshot' if match is None else ', '.join(match['historical_screen_ids']) or 'unmapped'
    routes.append(f"{route(p)} · Dec 22 links {mapped} · {status(str(p.relative_to(app)))} · historical links {', '.join(ids) or 'unmapped'}\nStatic TSX candidates (excludes dynamic imports and inherited layouts) — {', '.join(dependencies(p)) or 'unresolved'}")
routes += ['## API inventory']+[route(p) for p in api]
journeys = ['## Planned journey contracts']+[fields(r,'journey_family_id family actors actions_to_specify screen_references required_exception_examples') for r in rows(design/'journey-register.csv')]
journeys += ['## Review scenarios and historical frame counts']
counts = {r['id']:r['frames'] for r in manifest['journeys']}
for row in read(review/'journeys.json'):
    journeys.append(fields(row,'id title roles actions sequence')+' · frames '+str(counts.get(row['id'],'unknown')))
candidates = ['## JSX candidates by source file · line column element event or destination attributes']
for p,items in elements.items():
    candidates.append('### '+p+'\n\n'+lines(items))
contracts = {c: (sig/'experience'/f'{c}.md').read_text() for c in sorted({r['chapter'] for r in groups.values()})}
guide = ['## Design and workflow specifications · targets only, never runtime evidence',
         (sig/'experience/patterns.md').read_text(),(sig/'experience/journeys.md').read_text()]
for kind in ('journeys','patterns'):
    for ident, item in supplement[kind].items():
        guide.append('## December 22 proposal · '+ident+'\n\n'+lines(
            name.replace('_',' ')+ ' — '+value for name,value in item.items()))
docs = {'AcademyOS-Complete-Experience-Handoff.md':'\n\n'.join([intro,*parts.values(),*routes,*journeys,*guide,*contracts.values(),*candidates]),
        'AcademyOS-Apex-Deviations.md':intro+'\n## Review queue · reassess historical findings\n\n'+lines(
            f"{k} {screens[k]['screen']} · {status(k)} · {dec.get(k,{}).get('scope','outside snapshot')} · {deviations.get(k,'Inspect current journey')}" for k in screens)}
for chapter in sorted({r['chapter'] for r in groups.values()}):
    docs[f'AcademyOS-{chapter}.md']=intro+'\n\n## Historical guidance only\n\n'+contracts[chapter]+'\n\n'+'\n\n'.join(v for k,v in parts.items() if groups[k]['chapter']==chapter)
page = """<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1">
<title>AcademyOS · Experience map</title><style>
body{max-width:1060px;margin:auto;padding:2rem;background:#f2f4f9;color:#172237;font:16px/1.55 system-ui}
header{background:#18223a;color:white;padding:1.5rem;border-radius:16px}h1{margin:0}
nav{position:sticky;top:0;padding:1rem 0;background:#f2f4f9}input,select{padding:.7rem;font:inherit;max-width:100%}
details{background:white;margin:.5rem 0;padding:1rem;border-radius:12px;overflow-wrap:anywhere}
summary{font-weight:650;cursor:pointer;color:#203b92}article{white-space:pre-wrap}
</style><header><h1>AcademyOS · Experience map</h1><article>"""+html.escape(intro.split('\n',1)[1])+"""</article></header>
<nav><input id="query" aria-label="Search" placeholder="Search actions, IDs, routes">
<select id="portal" aria-label="Portal"><option value="">All sections</option>"""
sections = [(groups[k]['chapter'],s) for k,s in parts.items()]
sections += [('design',v) for v in [*guide,*contracts.values()]]
sections += [('routes',s) for s in routes]+[('journeys',s) for s in journeys]+[('components',s) for s in candidates]
page += ''.join('<option>'+html.escape(c)+'</option>' for c in sorted(set(c for c,_ in sections)))
page += '</select> <output id="count"></output></nav>'
for c,s in sections:
    title,_,body = s.partition('\n')
    page += f'<details data-group="{html.escape(c)}"><summary>{html.escape(title.lstrip("# "))}</summary><article>{html.escape(body)}</article></details>'
docs['AcademyOS-Experience-Map.html']=page+"""<script>
const query=document.querySelector('#query'), portal=document.querySelector('#portal');
function update(){let n=0;for(const el of document.querySelectorAll('details')){
el.hidden=!!((portal.value&&portal.value!==el.dataset.group)||!el.textContent.toLowerCase().includes(query.value.toLowerCase()));
if(!el.hidden)n++}document.querySelector('#count').textContent=n+' entries'}
query.oninput=portal.onchange=update;update()
</script></html>"""
if len(parts) != len(screens) or len(set(p.relative_to(app).as_posix() for p in pages)) != len(pages):
    raise SystemExit('Incomplete map inventory')
if fingerprint()!=sha:
    raise SystemExit('Source changed during collection. Retry.')
for name,body in docs.items():
    if re.search(r'(?i)/Users/|[\w.+-]+@[\w.-]+\.\w+|bearer\s+[\w.-]{10,}|sk_(live|test)_|-----BEGIN .*PRIVATE KEY|eyJ[\w-]{8,}\.eyJ|(?:password|api_key|secret|cookie)\s*[:=]\s*\S+',body):
        raise SystemExit('Review sensitive content in '+name)
changed=[]
for name,body in docs.items():
    target=out/name
    data=(body.rstrip()+'\n').encode()
    if target.is_file() and target.read_bytes()==data:
        continue
    changed.append(name)
    if not args.check:
        out.mkdir(parents=True,exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=out,delete=False) as f:
            f.write(data)
        os.replace(f.name,target)
print(f'{len(docs)} exports, {len(changed)} differences, {len(drift)} changed recorded capture inputs')
if changed and args.check:
    raise SystemExit('Stale exports: '+', '.join(changed))
