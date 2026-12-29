"""Exercise the launch migration and signed operations in the populated EX-30 database."""
import hashlib
import json
import runpy
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS = ROOT / 'supabase/migrations'
TrainerBoundary = runpy.run_path(str(ROOT / 'scripts/trainers/test_boundary.py'))['TrainerBoundary']


def literal(value):
    return "'" + str(value).replace("'", "''") + "'"


def run(test):
    def uid():
        return str(uuid.uuid4())

    def data(table, exclusions=''):
        return json.loads(test.sql(f"select coalesce(jsonb_agg(to_jsonb(t){exclusions} order by id),'[]') "
                                   f"from academy.{table} t"))

    history = {table: data(table) for table in ('platform_invoices', 'platform_claims', 'platform_settlements',
                                               'platform_subscriptions', 'platform_plan_versions')}
    test.sql((MIGRATIONS / '20261129120000_ex30_multi_academy.sql').read_text())
    test.sql((MIGRATIONS / '20261207120000_ex30_manual_prepaid_launch.sql').read_text())
    test.sql((MIGRATIONS / '20261208120000_ex30_prepaid_history_documents.sql').read_text())
    for table, rows in history.items():
        assert data(table, "-'superseded_at'" if table == 'platform_invoices' else '') == rows, table

    def day(date):
        test.sql("create or replace function academy.x23_now() returns timestamptz language sql stable "
                 f"as $$ select '{date} 12:00+02'::timestamptz $$")

    def scope(a, view='owner', subject='user_owner', selected=None, ok=True):
        selector = 'prepaid_' + view + (f'_{selected}' if selected else '')
        result = test.sql(f"select public.x23_context_v1('{a}','{selector}')", subject, ok=ok)
        return json.loads(result) if ok else None

    def quote(a, months, subject='user_owner', ok=True):
        raw = test.sql(f"select public.x23_context_v1('{a}','prepaid_quote_{months}')", subject, ok=ok)
        return json.loads(raw)['quote'] if ok else None

    def cmd(a, action, payload, subject='user_owner', operation=None, ok=True):
        raw = test.sql(f"select public.x23_command_v1('{a}','{operation or uid()}','{action}',"
                       f"{literal(json.dumps(payload))}::jsonb)", subject, ok=ok)
        return json.loads(raw) if ok else None

    def issue(a, months, subject='user_owner'):
        proposed = quote(a, months, subject)
        saved = cmd(a, 'prepaid_issue', {key: proposed[key] for key in ('months', 'revision')}, subject)
        return saved['id'], proposed

    def confirm(a, cla, reason='Fictional receiving account confirmed', **kwargs):
        return cmd(a, 'prepaid_review', dict(claim=cla, version=1, decision='accepted', credited=True, reason=reason),
                   'user_platform', **kwargs)

    def recover(a, op, subject):
        return json.loads(test.sql(f"select public.x23_operation_v1('{a}','{op}')", subject))

    def proof(a, cla, v='platform', subject='user_platform', **kwargs):
        return cmd(a, 'prepaid_proof', dict(claim=cla, view=v), subject, **kwargs)

    def change(a, act, data, subject):
        return json.loads(test.sql(f"select public.x30_plan_change_v1('{a}','{uid()}','{act}',"
                                   f"{literal(json.dumps(data))}::jsonb)", subject))

    day('2026-11-15')
    academy_a, _ = test.academy('user_owner')
    academy_b, _ = test.academy('user_other_owner')
    academy_c, _ = test.academy('user_other_owner')
    org = uid()
    test.sql(f"update academy.academies set organization_id='{org}' where id in ('{academy_a}','{academy_b}');"
             f"update academy.academies set organization_id='{uid()}' where id='{academy_c}'")
    v1 = test.sql("select id from academy.platform_plan_versions where version=1")
    v2 = test.sql("select id from academy.platform_plan_versions where version=2")
    assigned = cmd(academy_a, 'assign', {'plan': v1, 'start': '2026-11-01'}, 'user_platform')
    cmd(academy_b, 'assign', {'plan': v2, 'start': '2026-11-01'}, 'user_platform')
    cmd(academy_c, 'assign', {'plan': v2, 'start': '2026-11-01'}, 'user_platform')
    cmd(academy_a, 'issue', {'subscription': assigned['id']}, 'user_platform', ok=False)
    cmd(academy_a, 'prepaid_cycle', {'view': 'owner'}, ok=False)
    scope(academy_b, ok=False)  # Matching organization does not grant an academy membership.
    scope(academy_c, ok=False)
    scope(academy_a, 'platform', ok=False)
    quote(academy_b, 3, ok=False)
    quote(academy_a, 2, ok=False)
    test.sql("set role authenticated; select proof from academy.platform_prepaid_claim_details", ok=False)
    test.sql("set role anon; select * from academy.platform_prepaid_terms", ok=False)

    addon = json.loads(test.sql(f"select public.x30_commercial_completion_v1('{academy_a}','{uid()}','addon_add',"
                                "jsonb_build_object('code','extra_programs','quantity',1,'effectiveOn','2026-12-01'))",
                                'user_owner'))
    assert addon['effectiveOn'] == '2026-12-01'
    for term, end in [(1, '2026-12-14'), (3, '2027-02-14'), (6, '2027-05-14'), (12, '2027-11-14')]:
        current = quote(academy_a, term)
        assert (current['planVersion'], current['monthlyPrice'], current['start'], current['end'],
                current['discount'], current['months']) == (1, 100000, '2026-11-15', end, 0, term)
        assert current['amount'] == 100000 * term + 23333 + 50000 * (term - 1)
        assert current['cancellationPolicy'] == ('annual_full_month_review' if term == 12 else 'no_unused_refund')
        assert any(line['code'] == 'extra_programs' and line['start'] == '2026-12-01'
                   and line['end'] == '2026-12-14' and line['amount'] == 23333 for line in current['lines'])

    invoice, proposed = issue(academy_a, 3)
    amount = proposed['amount']
    assert quote(academy_a, 3)['alreadyIssued']
    cmd(academy_a, 'prepaid_issue', {'months': 3, 'revision': proposed['revision']}, ok=False)
    assert len(scope(academy_a)['lines']) == 6
    cmd(academy_a, 'claim', {'invoice': invoice, 'amount': amount, 'reference': 'Unproven payment'}, ok=False)
    scope(academy_b, subject='user_other_owner', selected=invoice, ok=False)
    # Only the signed HTTP adapter accepts uploads in the app. SQL checks the
    # normalized format and scope. The connected test sends a decoded real image.
    image = '/9j//9k='
    fields = dict(invoice=invoice, amount=amount-100, reference='Fictional underpayment',
                  transferredOn='2026-11-15', sender='Fictional Sender', method='instapay', proof=image)
    cmd(academy_a, 'prepaid_claim', dict(fields, proof='eHl6eA=='), ok=False)
    cmd(academy_a, 'prepaid_claim', dict(fields, method='other'), ok=False)
    cmd(academy_a, 'prepaid_claim', fields, 'user_platform', ok=False)
    cmd(academy_b, 'prepaid_claim', fields, 'user_other_owner', ok=False)
    claim = cmd(academy_a, 'prepaid_claim', fields)
    assert claim['outcome'] == 'underpayment'
    cla = claim['id']
    pending = scope(academy_a)
    assert pending['invoices'][0]['state'] == 'pending' and pending['invoices'][0]['paid'] == 0
    assert pending['paidThrough'] is None and pending['automaticRenewal'] is False
    assert pending['claims'][0]['amount'] == amount-100 and 'image' not in pending['claims'][0]
    proof(academy_b, cla, 'owner', 'user_other_owner', ok=False)
    proof(academy_a, cla, 'owner', 'user_other_owner', ok=False)
    assert proof(academy_a, cla)['image'] == image
    confirm(academy_a, cla, ok=False)
    rejection = dict(claim=cla, version=1, decision='rejected', reason='Fictional payment was short', credited=False)
    cmd(academy_a, 'prepaid_review', rejection, ok=False)
    cmd(academy_a, 'prepaid_review', dict(rejection, reason=''), 'user_platform', ok=False)
    rejected_op = uid()
    rejected = cmd(academy_a, 'prepaid_review', rejection, 'user_platform', rejected_op)
    assert rejected['decision'] == 'rejected'
    assert cmd(academy_a, 'prepaid_review', rejection, 'user_platform', rejected_op) == rejected
    assert scope(academy_a)['invoices'][0]['state'] == 'due'
    assert scope(academy_a)['paidThrough'] is None
    cmd(academy_a, 'prepaid_claim', dict(fields, reference='  FICTIONAL UNDERPAYMENT  '), ok=False)

    submitted_op = uid()
    paid_fields = dict(fields, amount=amount+2300, reference='Synthetic confirmed transfer')
    recorded = cmd(academy_a, 'prepaid_claim', paid_fields, operation=submitted_op)
    assert recorded['outcome'] == 'overpayment'
    assert recover(academy_a, submitted_op, 'user_owner') == recorded
    assert recorded == cmd(academy_a, 'prepaid_claim', paid_fields, operation=submitted_op)
    paid_claim = recorded['id']
    confirm(academy_a, paid_claim, ok=False)  # Review requires the same authorized reviewer to have checked proof.
    proof(academy_a, paid_claim)
    cmd(academy_a, 'review', dict(claim=paid_claim, version=1, reason='Legacy bypass', decision='accepted'),
        'user_platform', ok=False)
    test.sql("""
      create function academy.fixture_prepaid_rollback() returns trigger language plpgsql as $$
      begin
        if new.action='platform_prepaid.accepted' then raise exception 'Fixture rollback after approval'; end if;
        return new;
      end $$;
      create trigger fixture_prepaid_rollback before insert on academy.audit_events
        for each row execute function academy.fixture_prepaid_rollback();
    """)
    confirm(academy_a, paid_claim, ok=False)
    assert scope(academy_a)['invoices'][0]['state'] == 'pending'
    assert scope(academy_a)['paidThrough'] is None
    assert test.sql(f"select count(*) from academy.platform_settlements where invoice_id='{invoice}'") == '0'
    test.sql("drop trigger fixture_prepaid_rollback on academy.audit_events")
    approval_op = uid()
    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = pool.map(lambda _: confirm(academy_a, paid_claim, operation=approval_op), range(2))
    assert first == second == recover(academy_a, approval_op, 'user_platform')
    assert first['credit'] == 2300 and first['paidThrough'] == '2027-02-14'
    assert test.sql(f"select count(*) from academy.platform_settlements where invoice_id='{invoice}'") == '1'
    assert test.sql(f"select count(*) from academy.audit_events where operation_id='{approval_op}' "
                    "and action='platform_prepaid.accepted'") == '1'
    assert test.sql(f"select count(*) from academy.platform_subscriptions where academy_id='{academy_a}'") == '1'
    assert test.sql(f"select count(*) from academy.platform_commerce_operations where academy_id='{academy_a}' "
                    "and (result ? 'image' or result ? 'proof' or result ? 'sender')") == '0'
    finance = scope(academy_a, 'platform', 'user_platform')
    assert finance['invoices'][0]['cash'] == amount+2300 and finance['invoices'][0]['paid'] == amount
    assert finance['creditBalance'] == 2300 and len(finance['recognition']) == 3
    assert sum(item['recognized'] for item in finance['recognition']) == 0
    assert sum(item['amount'] for item in finance['recognition']) == amount
    assert scope(academy_a)['recognition'] == []
    cmd(academy_a, 'prepaid_purge_proof', {'claim': paid_claim}, 'user_platform', ok=False)
    print('PASS prepaid terms and period lines, pending balance, underpayment, rejection, proof and role isolation, overpayment, rollback and one settlement')

    other_invoice, other_quote = issue(academy_b, 6, 'user_other_owner')
    other_fields = dict(paid_fields, invoice=other_invoice, amount=other_quote['amount'])
    other = cmd(academy_b, 'prepaid_claim', other_fields, 'user_other_owner')['id']
    proof(academy_b, other)
    confirm(academy_b, other, ok=False)  # A confirmed reference cannot be allocated across academies.
    assert scope(academy_b, subject='user_other_owner')['invoices'][0]['paid'] == 0
    cmd(academy_b, 'prepaid_review', dict(rejection, claim=other), 'user_platform')
    other_exact = cmd(academy_b, 'prepaid_claim', dict(other_fields, reference='Second confirmed transfer'),
                      'user_other_owner')['id']
    proof(academy_b, other_exact)
    confirm(academy_b, other_exact)

    expiry_invoice, _ = issue(academy_c, 12, 'user_other_owner')
    day('2026-12-01')
    scope_a = scope(academy_a, 'platform', 'user_platform')
    assert sum(item['recognized'] for item in scope_a['recognition']) == 53333
    assert test.sql(f"select academy.x30_prepaid_limit('{academy_a}','programs')") == '3'
    expiry = scope(academy_c, subject='user_other_owner')['invoices'][0]
    assert expiry['state'] == 'expired'
    cmd(academy_c, 'prepaid_claim', dict(fields, invoice=expiry_invoice, reference='Late synthetic transfer'),
        'user_other_owner', ok=False)
    replacement, annual_quote = issue(academy_c, 12, 'user_other_owner')
    assert replacement != expiry_invoice
    assert scope(academy_c, subject='user_other_owner', selected=expiry_invoice)['invoices'][-1]['state'] == 'superseded'
    annual_claim = cmd(academy_c, 'prepaid_claim',
                       dict(fields, invoice=replacement, amount=annual_quote['amount'], reference='Annual synthetic transfer',
                            transferredOn='2026-12-01'), 'user_other_owner')['id']
    proof(academy_c, annual_claim)
    confirm(academy_c, annual_claim)
    assert scope(academy_c, 'platform', 'user_platform')['invoices'][0]['unusedFullMonths'] == 1100000

    v3 = test.sql("insert into academy.platform_plan_versions(version,price,trial_days,program_limit,created_by) "
                  "values(3,115000,14,2,'fictional fixture') returning id")
    increase = change(academy_a, 'propose', {'toPlan': v3, 'effectiveOn': '2027-02-15'}, 'user_platform')
    change(academy_a, 'accept', {'changeId': increase['id']}, 'user_owner')
    decrease = change(academy_b, 'propose', {'toPlan': v1, 'effectiveOn': '2027-05-15'}, 'user_platform')
    assert decrease['status'] == 'pending'
    assert quote(academy_a, 1) is None and scope(academy_a)['automaticRenewal'] is False

    day('2027-02-15')
    assert scope(academy_a)['needsCycleInvoice']
    assert quote(academy_a, 1)['planVersion'] == 3
    # The due-cycle control is exposed to the Platform Owner in the UI. Prove
    # the same role can issue it and that an Academy Owner cannot claim that
    # platform view.
    cmd(academy_a, 'prepaid_cycle', {'view': 'platform'}, 'user_owner', ok=False)
    cycle_op = uid()
    next_cycle = cmd(academy_a, 'prepaid_cycle', {'view': 'platform'}, 'user_platform', operation=cycle_op)
    assert cmd(academy_a, 'prepaid_cycle', {'view': 'platform'}, 'user_platform', operation=cycle_op) == next_cycle
    upcoming = scope(academy_a, 'platform', 'user_platform')
    assert upcoming['invoices'][0]['start'] == '2027-02-15' and upcoming['invoices'][0]['paid'] == 0
    assert upcoming['paidThrough'] == '2027-02-14'
    assert upcoming['invoices'][0]['id'] == next_cycle['id']
    assert test.sql(f"select plan_id from academy.platform_subscriptions where academy_id='{academy_a}'") == v1
    proof(academy_a, paid_claim, ok=False)
    cmd(academy_a, 'prepaid_purge_proof', {'claim': paid_claim}, ok=False)
    deleted = cmd(academy_a, 'prepaid_purge_proof', {'claim': paid_claim}, 'user_platform')
    assert deleted['id'] == paid_claim and test.sql(f"select proof is null from academy.platform_prepaid_claim_details where claim_id='{paid_claim}'") == 't'
    assert scope(academy_a, selected=invoice)['claims'][0]['proofStatus'] == 'deleted'
    new_paid = cmd(academy_a, 'prepaid_claim', dict(fields, invoice=next_cycle['id'], amount=next_cycle['amount'],
                                                   reference='New agreed plan transfer', transferredOn='2027-02-15'))['id']
    proof(academy_a, new_paid)
    confirm(academy_a, new_paid)
    assert test.sql(f"select plan_id from academy.platform_subscriptions where academy_id='{academy_a}'") == v3
    assert test.sql(f"select applied_at is not null from academy.platform_plan_change_requests where id='{increase['id']}'") == 't'
    assert scope(academy_a, selected=invoice)['invoices'][-1]['monthlyPrice'] == 100000
    day('2027-05-15')
    unresolved_quote = quote(academy_b, 1, 'user_other_owner')
    assert unresolved_quote['planVersion'] == 2
    assert scope(academy_b, subject='user_other_owner')['paidThrough'] == '2027-05-14'
    change(academy_b, 'accept', {'changeId': decrease['id']}, 'user_other_owner')
    cmd(academy_b, 'prepaid_issue', {'months': 1, 'revision': unresolved_quote['revision']}, 'user_other_owner', ok=False)
    changed_invoice, agreed = issue(academy_b, 1, 'user_other_owner')
    assert agreed['planVersion'] == 1 and agreed['programLimit'] == 2
    assert test.sql(f"select plan_id from academy.platform_subscriptions where academy_id='{academy_b}'") == v2
    lower_claim = cmd(academy_b,'prepaid_claim',
                      dict(fields, invoice=changed_invoice, amount=agreed['amount'], reference='Confirmed lower plan transfer',
                           transferredOn='2027-05-15'), 'user_other_owner')['id']
    proof(academy_b, lower_claim)
    confirm(academy_b, lower_claim)
    assert test.sql(f"select plan_id from academy.platform_subscriptions where academy_id='{academy_b}'") == v1
    for table in ('platform_claims','platform_settlements','platform_subscriptions'):
        current = {row['id']: row for row in data(table)}
        assert all(current[row['id']] == row for row in history[table]), table
    print('PASS expiry and proof deletion, duplicate transfer across academies, prior-cycle cash and recognition, accepted and unresolved changes, automatic collection inactive and legacy history unchanged')

    def read_history(a, selector, subject='user_owner', ok=True):
        raw = test.sql(f"select public.x23_context_v1('{a}',{literal(selector)})", subject, ok=ok)
        return json.loads(raw) if ok else None

    # Reopen the original paid term after a successor has been settled.
    latest = scope(academy_a, 'platform', 'user_platform')
    original_term = scope(academy_a, 'platform', 'user_platform', selected=invoice)
    assert original_term['financeInvoice'] == invoice
    assert sum(row['amount'] for row in latest['recognition']) == next_cycle['amount']
    assert sum(row['recognized'] for row in original_term['recognition']) == amount
    assert scope(academy_a, selected=invoice)['recognition'] == []

    receipt = read_history(academy_a, f'prepaid_document_owner_receipt_{invoice}')
    assert receipt['invoice']['cash'] == amount+2300 and receipt['invoice']['credit'] == 2300
    assert receipt['invoice']['settlementId'] == first['settlement']
    assert receipt['invoice']['issuedOn'] == '2026-11-15'
    assert receipt['invoice']['planVersion'] == 1
    assert receipt['lines'] == original_term['lines']
    assert set(receipt) == {'academyName', 'invoice', 'lines'}
    assert not {'reference', 'sender', 'image', 'proof'} & set(receipt['invoice'])
    assert read_history(academy_c, f'prepaid_document_owner_invoice_{expiry_invoice}',
                        'user_other_owner')['invoice']['state'] == 'superseded'
    read_history(academy_c, f'prepaid_document_owner_receipt_{expiry_invoice}', 'user_other_owner', ok=False)
    read_history(academy_b, f'prepaid_document_owner_receipt_{invoice}', 'user_other_owner', ok=False)
    read_history(academy_a, f'prepaid_document_platform_receipt_{invoice}', ok=False)
    read_history(academy_a, f'prepaid_document_owner_receipt_{invoice}', 'user_other_owner', ok=False)

    # Identical period and creation times deliberately exercise the cursor tie-breaker.
    test.sql(f"""
      with older as (
        insert into academy.platform_invoices(academy_id,subscription_id,amount,issued_on,due_on,period_start,
          period_end,created_by,superseded_at)
        select i.academy_id,i.subscription_id,i.amount,'2026-10-01','2026-10-01','2026-10-01','2026-10-31',
          'fixture',now() from academy.platform_invoices i cross join generate_series(1,15) where i.id='{invoice}'
        returning id
      )
      insert into academy.platform_prepaid_terms(invoice_id,plan_id,months,monthly_price,program_limit,
        storage_limit_bytes,quote_basis,expires_on,cancellation_policy)
      select o.id,t.plan_id,1,t.monthly_price,t.program_limit,t.storage_limit_bytes,'fixture','2026-10-15',
        'no_unused_refund' from older o cross join academy.platform_prepaid_terms t where t.invoice_id='{invoice}';
      insert into academy.audit_events(actor,academy_id,action,operation_id,details)
      select 'fixture','{academy_a}','platform_prepaid.claim',gen_random_uuid(),
        jsonb_build_object('id','{paid_claim}','sender','Synthetic sensitive field') from generate_series(1,22);
      insert into academy.audit_events(actor,academy_id,action,operation_id)
      values('fixture','{academy_a}','platformXprepaid.claim',gen_random_uuid());
    """)
    first_page = read_history(academy_a, 'prepaid_history_owner_invoices_start')
    assert len(first_page['items']) == 12 and first_page['nextCursor'] == first_page['items'][-1]['id']
    assert [item['id'] for item in first_page['items'][:2]] == [next_cycle['id'], invoice]
    second_page = read_history(academy_a, 'prepaid_history_owner_invoices_' + first_page['nextCursor'])
    assert len(second_page['items']) == 5 and second_page['nextCursor'] is None
    ordered = [item['id'] for item in first_page['items'] + second_page['items']]
    expected = json.loads(test.sql(f"select jsonb_agg(i.id order by i.period_start desc,i.created_at desc,i.id desc) "
                                   "from academy.platform_invoices i join academy.platform_prepaid_terms t on t.invoice_id=i.id "
                                   f"where i.academy_id='{academy_a}'"))
    assert ordered == expected and len(set(ordered)) == 17
    read_history(academy_b, 'prepaid_history_owner_invoices_' + first_page['nextCursor'], 'user_other_owner', ok=False)
    read_history(academy_a, 'prepaid_history_owner_invoices_start', 'user_other_owner', ok=False)
    read_history(academy_a, 'prepaid_history_owner_audit_start', ok=False)
    events = read_history(academy_a, 'prepaid_history_platform_audit_start', 'user_platform')
    assert len(events['items']) == 20 and events['nextCursor'] == events['items'][-1]['id']
    assert set(events['items'][0]) == {'id', 'event', 'at', 'operation', 'target'}
    earlier = read_history(academy_a, 'prepaid_history_platform_audit_' + events['nextCursor'], 'user_platform')
    assert int(events['items'][-1]['id']) > int(earlier['items'][0]['id'])
    assert all(item['event'].startswith('platform_prepaid.') for item in events['items'] + earlier['items'])
    read_history(academy_b, 'prepaid_history_platform_audit_' + events['nextCursor'], 'user_platform', ok=False)
    print('PASS stable scoped invoice and audit pages, historical recognition, and synthetic document projections')

    for version in ('20261206131000_ex30_private_commercial_rls.sql',
                    '20261209120000_ex30_owner_settings_and_demo_reactivation.sql',
                    '20261210120000_ex30_platform_owner_overview.sql',
                    '20261210121000_ex30_versioned_catalog_administration.sql',
                    '20261211120000_ex30_capacity_limits_and_audit.sql'):
        test.sql((MIGRATIONS / version).read_text())
    overview_sql = "select public.x23_context_v1(null,'platform_overview')"
    test.sql(overview_sql, 'user_owner', ok=False)
    test.sql(overview_sql, 'user_other_owner', ok=False)
    test.sql('set role anon; ' + overview_sql, ok=False)
    test.sql("set role authenticated; select academy.x30_platform_overview()", ok=False)
    overview = json.loads(test.sql(overview_sql, 'user_platform'))
    assert any(item['id'] == academy_a for item in overview['customers'])
    assert overview['customerCount'] == int(test.sql("select count(*) from academy.academies where account_type<>'demo'"))
    assert set(overview['demos']) == {'active', 'held', 'deleted'}
    assert all(set(item) == {'id', 'academy', 'name', 'due', 'amount', 'prepaid'} for item in overview['outstanding'])
    assert all(set(item) == {'id', 'invoice', 'academy', 'name', 'submitted', 'amount', 'prepaid'} for item in overview['claims'])
    print('PASS signed platform overview, role refusals and bounded commercial projections')
    day('2027-03-01')

    def catalog():
        return json.loads(test.sql("select public.x23_context_v1(null,'platform_catalog')", 'user_platform'))['items']

    def catalog_command(action, fields, op=None, subject='user_platform', ok=True):
        raw = test.sql(f"select public.x23_command_v1(null,'{op or uid()}',{literal(action)},"
                       f"{literal(json.dumps(fields))}::jsonb)", subject, ok=ok)
        return json.loads(raw) if ok else None

    terms_before = {table: data(table) for table in ('platform_subscriptions', 'platform_invoices',
                   'platform_settlements')}
    test.sql("select public.x23_context_v1(null,'platform_catalog')", 'user_owner', ok=False)
    test.sql("set role authenticated; select * from academy.platform_catalog_versions", ok=False)
    fields = dict(kind='plan', family='catalog_test', name='Fictional catalog plan', price=125000,
                  programLimit=7, storageBytes=8000000000, unit='flat', eligibleFrom=1, effectiveOn='2027-03-03')
    catalog_command('catalog_save', fields, subject='user_owner', ok=False)
    save_op = uid()
    draft = catalog_command('catalog_save', fields, save_op)
    assert catalog_command('catalog_save', fields, save_op) == draft
    assert json.loads(test.sql(f"select public.x23_operation_v1(null,'{save_op}')", 'user_platform')) == draft
    updated = catalog_command('catalog_save', dict(fields, id=draft['id'], revision=1, price=130000))
    catalog_command('catalog_publish', dict(id=draft['id'], revision=1), ok=False)
    publish_op = uid()
    transition = dict(id=updated['id'], revision=updated['revision'])
    published = catalog_command('catalog_publish', transition, publish_op)
    assert catalog_command('catalog_publish', transition, publish_op) == published
    catalog_command('catalog_save', dict(fields, id=published['id'], revision=published['revision']), ok=False)
    offer = next(row for row in catalog() if row['id'] == published['id'])
    assert offer['price'] == 130000 and offer['version'] >= 3
    assigned_plan = test.sql(f"select plan_id from academy.platform_catalog_versions where id='{published['id']}'")
    new_academy, _ = test.academy('user_owner')
    assignment_op = uid()
    assignment = dict(plan=assigned_plan, start='2027-03-04')
    cmd(new_academy, 'assign', assignment, 'user_platform', operation=assignment_op, ok=False)
    day('2027-03-04')
    receipt = cmd(new_academy, 'assign', assignment, 'user_platform', operation=assignment_op)
    catalog_command('catalog_retire', dict(id=published['id'], revision=published['revision']))
    assert cmd(new_academy, 'assign', assignment, 'user_platform', operation=assignment_op) == receipt
    unassigned, _ = test.academy('user_other_owner')
    cmd(unassigned, 'assign', assignment, 'user_platform', ok=False)
    assert test.sql(f"select price from academy.platform_plan_versions where id='{assigned_plan}'") == '130000'

    draft_addon = catalog_command('catalog_save', dict(fields, kind='addon', family='catalog_storage',
      name='Fictional storage', price=4000, unit='storage_gb', effectiveOn='2027-03-04'))
    live_addon = catalog_command('catalog_publish', dict(id=draft_addon['id'], revision=draft_addon['revision']))
    sku = test.sql(f"select addon_code from academy.platform_catalog_versions where id='{live_addon['id']}'")
    addon_op = uid()
    def add_on(op, ok=True):
        raw = test.sql(f"select public.x30_commercial_completion_v1('{new_academy}','{op}','addon_add',"
                       f"jsonb_build_object('code','{sku}','quantity',2,'effectiveOn','2027-03-18'))",
                       'user_owner', ok=ok)
        return json.loads(raw) if ok else None
    attached = add_on(addon_op)
    catalog_command('catalog_retire', dict(id=live_addon['id'], revision=live_addon['revision']))
    assert add_on(addon_op) == attached
    add_on(uid(), ok=False)
    assert test.sql(f"select unit_price from academy.platform_subscription_addons where addon_code='{sku}'") == '4000'
    assert len(data('platform_subscriptions')) == len(terms_before['platform_subscriptions']) + 1
    for table, rows in terms_before.items():
        assert [item for item in data(table) if item['id'] in {row['id'] for row in rows}] == rows, table
    day('2027-03-01')
    print('PASS catalog drafts, stale edits, restricted access, effective dates, retirement and original replay')

    def settings(subject='user_owner', ok=True):
        raw = test.sql(f"select public.x23_context_v1('{academy_a}','owner_settings')",subject,ok=ok)
        return json.loads(raw) if ok else None

    def recovery(a, operation, subject):
        return json.loads(test.sql(f"select public.x23_operation_v1('{a}','{operation}')",subject))

    settings('user_other_owner',ok=False)
    settings('user_platform',ok=False)
    original = settings()
    assert original['revision'] == 0 and original['cancellation']['canCancel']
    assert original['usage']['storageBytes'] is None
    profile = {'revision':0,'profile':{'billingName':'Fictional billing','billingEmail':'billing@example.invalid'},
               'preferences':{'billingReminders':False}}
    profile_op = uid()
    saved = cmd(academy_a,'owner_settings_save',profile,operation=profile_op)
    assert saved == recovery(academy_a,profile_op,'user_owner')
    assert cmd(academy_a,'owner_settings_save',profile,operation=profile_op) == saved
    cmd(academy_a,'owner_settings_save',profile,ok=False)
    cmd(academy_a,'owner_settings_save',dict(profile,preferences={'billingReminders':True}),operation=profile_op,ok=False)
    assert settings()['profile'] == profile['profile'] and settings()['preferences'] == profile['preferences']
    assert test.sql(f"select details ? 'billingEmail' from academy.audit_events where operation_id='{profile_op}'") == 'f'
    def program_limit():
        return read_history(academy_a,'owner')['subscription']['programLimit']

    base_limit = program_limit()
    exception_op = uid()
    fields = {'programLimit':base_limit+3,'expiresOn':'2027-03-01','reason':'Synthetic seasonal capacity'}
    cmd(academy_a,'platform_grant_program_exception',fields,ok=False)
    grant = cmd(academy_a,'platform_grant_program_exception',fields,'user_platform',operation=exception_op)
    assert grant == recovery(academy_a,exception_op,'user_platform')
    assert program_limit() == base_limit+3
    assert test.sql(f"select resource from academy.platform_capacity_exceptions where id='{exception_op}'") == 'program'
    # Persist headroom consumption while the exception is active. The expiry
    # check and the day bump then run in their own sessions: production
    # requests always plan the guard fresh, and one psql transaction would
    # keep the inlined x23_now snapshot frozen for the whole batch.
    test.sql(f"""
      insert into academy.training_programs(id,academy_id,branch_id,sport_id,context_version,timezone,
        definition,starts_on,ends_on,expected_count,window_count,review_root,prepared_root,created_by)
      select gen_random_uuid(),z.academy_id,z.branch_id,z.sport_id,1,'Africa/Cairo',
        '{{}}','2027-03-01','2027-03-01',1,1,repeat('a',64),repeat('a',64),'fixture'
      from academy.initial_setup z cross join generate_series(1,{base_limit+1})
      where z.academy_id='{academy_a}';
    """)
    day('2027-03-02')
    test.sql(f"""
      do $$
      begin
        perform academy.x23_check_write('{academy_a}','program');
        raise exception 'Expired capacity could still create programs';
      exception when sqlstate 'PT426' then null;
      end $$;
    """)
    assert read_history(academy_a,'platform_receivables','user_platform')['confirmedCash'] > 0
    read_history(academy_a,'platform_receivables',ok=False)
    assert program_limit() == base_limit
    billing_before = scope(academy_a)
    cancel_op = uid()
    cancelled = cmd(academy_a,'owner_cancel_renewal',{'revision':1},operation=cancel_op)
    assert cancelled == recovery(academy_a,cancel_op,'user_owner')
    assert cancelled == cmd(academy_a,'owner_cancel_renewal',{'revision':1},operation=cancel_op)
    assert scope(academy_a)['paidThrough'] == billing_before['paidThrough']
    assert scope(academy_a)['invoices'] == billing_before['invoices']
    assert settings()['cancellation']['canCancel'] is False
    day(cancelled['effectiveOn'])
    assert not scope(academy_a)['needsCycleInvoice'] and quote(academy_a,1) is None
    cmd(academy_a,'prepaid_cycle',{'view':'platform'},'user_platform',ok=False)
    cmd(academy_a,'prepaid_issue',{'months':1,'revision':'stale'},ok=False)
    for table in ('platform_billing_settings','platform_renewal_cancellations','platform_capacity_exceptions'):
        assert test.sql(f"select relrowsecurity from pg_class where oid='academy.{table}'::regclass") == 't'
        test.sql(f'set role authenticated;select * from academy.{table}',ok=False)

    demo = json.loads(test.sql("select public.x30_create_demo('Reactivation fixture',null,null)",'user_platform'))['academyId']

    def lifecycle(action, operation=None, subject='user_platform', ok=True):
        raw = test.sql(f"select public.x30_demo_lifecycle_v1('{demo}','{operation or uid()}','{action}')",subject,ok=ok)
        return json.loads(raw) if ok else None

    def preview(ok=True):
        return read_history(demo,'demo_preview','user_platform',ok=ok)

    demo_before = preview()
    lifecycle('reactivate',ok=False)
    lifecycle('hold')
    preview(ok=False)
    lifecycle('reactivate',subject='user_owner',ok=False)
    reactivate_op = uid()
    reactivated = lifecycle('reactivate',reactivate_op)
    assert reactivated == lifecycle('reactivate',reactivate_op) == recovery(demo,reactivate_op,'user_platform')
    assert preview() == demo_before
    lifecycle('hold')
    lifecycle('delete')
    lifecycle('reactivate',ok=False)
    preview(ok=False)
    assert recovery(demo,reactivate_op,'user_platform') == reactivated
    print('PASS scoped billing settings, original recovery, paid-through cancellation, temporary program quota and exact demo reactivation')

    # Approved plan capacities enforce atomically; the context exposes status,
    # usage and effective limits; the scoped audit reads and pages by cursor.
    # The seasonal program exception expired end of 2027-03-01, so the base
    # prepaid limit governs here again.
    day('2027-03-02')
    capacity_before = {table: data(table) for table in ('platform_invoices','platform_claims','platform_settlements',
                                                        'platform_subscriptions','platform_plan_versions')}
    for table, rows in capacity_before.items():
        assert data(table) == rows, table

    # The platform view is the production surface for limits and status: the
    # internal academy functions stay revoked from authenticated roles.
    platform_view = json.loads(test.sql(f"select public.x23_context_v1('{academy_a}','platform')", 'user_platform'))
    limits = platform_view['capacity']
    assert limits['enforced'] is True and limits['freeReference'] is None
    assert limits['resources']['program']['effective'] == base_limit, (limits['resources']['program'], base_limit)
    assert limits['resources']['player']['base'] is None and limits['resources']['player']['effective'] is None

    status = platform_view['commercialStatus']
    # The earlier renewal cancellation is real lifecycle state: paid access
    # continues through the settled period, with no renewal action available.
    assert status == {'state':'cancelled_paid','nextAction':'access_until_paid_through',
                      'accountType':'free','setupComplete':True,'paidThrough':'2027-03-14'}, status

    owner_view = json.loads(test.sql(f"select public.x23_context_v1('{academy_a}','owner')", 'user_owner'))
    assert owner_view['commercialStatus']['state'] == 'cancelled_paid'
    assert owner_view['capacity']['resources']['program']['effective'] == base_limit
    assert owner_view['capacityExceptionsAvailable'] is True
    assert platform_view['capacity']['resources']['staff']['used'] >= 1

    # Player and branch enforcement below, at and above the limit with a
    # versioned offer that carries approved numbers.
    offer_op = uid()
    offer = json.loads(test.sql(
        "select public.x23_command_v1(null,'" + offer_op + "','catalog_save',"
        "jsonb_build_object('kind','plan','family','capacity_check','name','Capacity fixture plan',"
        "'price',123456,'programLimit',50,'storageBytes',1000000000,'playerLimit',2,'branchLimit',1,'staffLimit',1,"
        "'unit','flat','eligibleFrom',1,'effectiveOn','2020-01-01'))::text", 'user_platform'))
    publish_op = uid()
    published = json.loads(test.sql(
        f"select public.x23_command_v1(null,'{publish_op}','catalog_publish',"
        f"jsonb_build_object('id','{offer['id']}','revision',{offer['revision']}))", 'user_platform'))
    assert published['status'] == 'published'
    offer_version = int(test.sql(f"select version from academy.platform_plan_versions where id="
                                 f"(select plan_id from academy.platform_catalog_versions where id='{offer['id']}')"))
    check_academy, check_branch = test.academy('user_owner')
    test.sql(f"update academy.academies set setup_complete=true where id='{check_academy}'")
    assign_op = uid()
    # Start inside the section's active window: the subscription period
    # (start+14 .. +1 month) must stay active through 2027-03-16.
    check_assignment = cmd(check_academy,'assign',{'plan':test.sql(
        "select id from academy.platform_plan_versions where version=%d" % offer_version),'start':'2027-02-05'},'user_platform')
    # Settle the capacity-check subscription directly (the prepaid-era launch
    # replaced the legacy claim path) so the guard judges capacity instead of
    # subscription state; the period (2027-02-19..2027-03-18) stays active
    # through every section day.
    test.sql(f"""
      insert into academy.platform_invoices(id,academy_id,subscription_id,amount,issued_on,due_on,
        period_start,period_end,created_by)
      values(gen_random_uuid(),'{check_academy}','{check_assignment['id']}',123456,'2027-03-02','2027-03-09',
        '2027-02-19','2099-12-31','fixture');
      insert into academy.platform_claims(id,academy_id,invoice_id,amount,reference,submitted_on,submitted_by)
      select i.id,i.academy_id,i.id,i.amount,'Capacity fixture payment','2027-03-02','fixture'
        from academy.platform_invoices i where i.subscription_id='{check_assignment['id']}';
      insert into academy.platform_settlements(academy_id,invoice_id,claim_id,amount,confirmed_by)
      select c.academy_id,c.invoice_id,c.id,c.amount,'fixture' from academy.platform_claims c
        where c.invoice_id=(select id from academy.platform_invoices where subscription_id='{check_assignment['id']}');
    """)

    # The canonical owner journey registers players; below, at and above the
    # approved player limit, plus the branch and staff guards.
    revision = test.candidates(check_academy,'First Fixture Player')['revision']

    def insert_player(name, ok=True):
        return test.register(check_academy, check_branch, name=name, revision=revision, different=True,
                             contact='fixture@example.invalid', ok=ok)
    insert_player('First Fixture Player')
    insert_player('Second Fixture Player')
    insert_player('Third Fixture Player', ok=False)
    assert int(test.sql(f"select count(*) from academy.players where academy_id='{check_academy}'")) == 2
    test.sql(f"insert into academy.branches(academy_id,name) values('{check_academy}','Second fixture branch')", 'user_owner', ok=False)
    assert int(test.sql(f"select count(*) from academy.branches where academy_id='{check_academy}'")) == 1
    staff_before = test.sql(f"select count(distinct identity_id) from academy.memberships "
                            f"where academy_id='{check_academy}' and status='active' and role in ('owner','manager','trainer')")
    test.sql(f"insert into academy.memberships(identity_id,academy_id,role,status) "
             f"select id,'{check_academy}','trainer','active' from academy.identities where clerk_subject='user_trainer'", 'user_owner', ok=False)
    staff_after = test.sql(f"select count(distinct identity_id) from academy.memberships "
                           f"where academy_id='{check_academy}' and status='active' and role in ('owner','manager','trainer')")
    assert staff_after == staff_before, (staff_before, staff_after)
    check_limits = json.loads(test.sql(f"select public.x23_context_v1('{check_academy}','platform')", 'user_platform'))['capacity']
    assert check_limits['resources']['player']['effective'] == 2 and check_limits['resources']['branch']['effective'] == 1
    assert check_limits['resources']['staff']['effective'] == 1 and check_limits['resources']['player']['used'] == 2

    # Concurrent canonical registration racing for the last free slot commits
    # exactly one: archive one real player through the lifecycle route (used=1
    # of quota 2), then two fresh registrations race; the advisory-locked
    # guard serializes them and refuses the loser.
    second_player = test.sql(f"select id from academy.players where academy_id='{check_academy}' "
                             "and normalized_name='second fixture player'")
    test.sql(f"select public.i2_set_player_archived_v1('{check_academy}','{second_player}','{uid()}',1,true)", 'user_owner')
    assert int(test.sql(f"select count(*) from academy.players where academy_id='{check_academy}' and archived_at is null")) == 1
    with ThreadPoolExecutor(max_workers=2) as pool:
        race_errors = []
        def race(name):
            try:
                return insert_player(name)
            except AssertionError as error:
                race_errors.append(str(error).splitlines()[0])
                return None
        outcomes = list(pool.map(race, ('Race Fixture Player A','Race Fixture Player B')))
    assert sum(1 for outcome in outcomes if outcome) == 1, (outcomes, race_errors)
    assert int(test.sql(f"select count(*) from academy.players where academy_id='{check_academy}' and archived_at is null")) == 2

    # Platform grant lifts the player cap with replay, and expiry restores it.
    # The owner role may not grant it.
    player_grant_op = uid()
    grant_fields = {'resource':'player','limit':3,'expiresOn':'2027-03-15','reason':'Synthetic squad expansion'}
    cmd(check_academy,'platform_grant_capacity_exception',grant_fields,'user_owner',ok=False)
    player_grant = cmd(check_academy,'platform_grant_capacity_exception',grant_fields,'user_platform',operation=player_grant_op)
    assert player_grant == recovery(check_academy,player_grant_op,'user_platform')
    insert_player('Third Fixture Player')
    assert int(test.sql(f"select count(*) from academy.players where academy_id='{check_academy}' and archived_at is null")) == 3
    lowered = json.loads(test.sql(f"select public.x23_context_v1('{check_academy}','owner')", 'user_owner'))
    assert lowered['capacity']['resources']['player']['exception']['limit'] == 3
    day('2027-03-16')
    insert_player('Fourth Fixture Player', ok=False)
    assert int(test.sql(f"select count(*) from academy.players where academy_id='{check_academy}' and archived_at is null")) == 3
    day('2027-03-02')

    # Capacity grant keeps the existing access contract: foreign academy and
    # wrong-role refusals, unchanged other capacities and one audit row.
    cmd(check_academy,'platform_grant_capacity_exception',{'resource':'branch','limit':5,'expiresOn':'2027-04-01','reason':'x'},'user_owner',ok=False)
    # Direct academy-schema invocation is refused even with a foreign subject:
    # only the signed gateway route may reach the grant writer.
    foreign_grant_op = uid()
    test.sql(f"select academy.x30_grant_capacity('{check_academy}','{foreign_grant_op}',"
             f"{literal(json.dumps({'resource':'branch','limit':5,'expiresOn':'2027-04-01','reason':'foreign attempt'}))}::jsonb)",
             'user_owner', ok=False)
    assert test.sql(f"select count(*) from academy.platform_capacity_exceptions where id='{foreign_grant_op}'") == '0'
    branch_op = uid()
    branch_fields = {'resource':'branch','limit':2,'expiresOn':'2027-04-01','reason':'Synthetic second venue'}
    probe = json.loads(test.sql(f"select public.x23_context_v1('{check_academy}','platform')", 'user_platform'))
    assert probe['capacity']['resources']['branch']['effective'] == 1, (probe['capacity']['resources']['branch'],
        json.loads(test.sql("select coalesce(jsonb_agg(to_jsonb(e) order by issued_at),'[]') from academy.platform_capacity_exceptions e "
                            f"where e.academy_id='{check_academy}'")))
    branch_grant = cmd(check_academy,'platform_grant_capacity_exception',branch_fields,'user_platform',operation=branch_op)
    assert branch_grant == cmd(check_academy,'platform_grant_capacity_exception',branch_fields,'user_platform',operation=branch_op)
    test.sql(f"insert into academy.branches(academy_id,name) values('{check_academy}','Second fixture branch')")
    assert int(test.sql(f"select count(*) from academy.branches where academy_id='{check_academy}'")) == 2

    # Scoped audit browsing with cursor paging and no contact payloads. The
    # projection exposes only the operating keys even though the underlying
    # ledger deliberately holds sender fields.
    audit = json.loads(test.sql("select public.x30_commercial_audit(null,null,null)", 'user_platform'))
    assert audit['total'] >= 3 and len(audit['items']) <= 20
    assert audit['items'] and all(set(item) == {'id','event','at','academy','academyName','operation'}
                                  for item in audit['items'])
    filtered = json.loads(test.sql("select public.x30_commercial_audit(null,null,'platform_commerce.catalog_publish')", 'user_platform'))
    assert filtered['items'] and all(item['event'] == 'platform_commerce.catalog_publish' for item in filtered['items'])
    paged = json.loads(test.sql(f"select public.x30_commercial_audit(null,{audit['items'][0]['id']},null)", 'user_platform'))
    assert paged['items'] and all(item['id'] < audit['items'][0]['id'] for item in paged['items'])
    scoped = json.loads(test.sql(f"select public.x30_commercial_audit('{check_academy}',null,null)", 'user_platform'))
    assert scoped['total'] >= 1 and all(item['academy'] == check_academy for item in scoped['items'])
    test.sql("select public.x30_commercial_audit(null,null,null)", 'user_owner', ok=False)
    test.sql(f"select public.x30_commercial_audit('{demo}',null,null)", 'user_platform', ok=False)
    print('PASS approved capacities, atomic player/branch enforcement, concurrency, expiry, scoped grants and paged audit')

    verify_finance_and_retention(test, academy_a, assigned['id'], first['settlement'], uid)
    verify_phases_345(test, academy_a, uid)
    verify_e2e_wiring(test, academy_a, uid)


def verify_finance_and_retention(test, academy_a, subscription_id, credit_settlement_id, uid):
    if not test.sql("select to_regclass('academy.platform_dunning_events')"):
        dunning_sql = (MIGRATIONS / '20261127120000_ex30_dunning_management.sql').read_text()
        before_patch, _, rest = dunning_sql.partition('do $migration$')
        _, _, after_patch = rest.partition('$migration$;')
        test.sql(before_patch + after_patch)
    test.sql((MIGRATIONS / '20261212120000_ex30_credits_refunds_finance_retention.sql').read_text())

    def cmd(academy, action, payload, subject='user_platform', operation=None, ok=True):
        scope_arg = 'null' if academy is None else literal(academy)
        raw = test.sql(
            f"select public.x23_command_v1({scope_arg},'{operation or uid()}',{literal(action)},"
            f"{literal(json.dumps(payload))}::jsonb)",
            subject,
            ok=ok,
        )
        return json.loads(raw) if ok else None

    def ctx(academy, view, subject='user_platform', ok=True):
        scope_arg = 'null' if academy is None else literal(academy)
        raw = test.sql(f"select public.x23_context_v1({scope_arg},{literal(view)})", subject, ok=ok)
        return json.loads(raw) if ok else None

    # 1. RLS enabled + zero privileges for anon/authenticated on Phase 2 and dunning tables.
    for table in (
        'platform_dunning_events',
        'platform_credit_allocations',
        'platform_refunds',
        'platform_export_jobs',
        'platform_retention_schedules',
    ):
        assert test.sql(f"select relrowsecurity from pg_class where oid='academy.{table}'::regclass") == 't', table
        for role in ('anon', 'authenticated'):
            for priv in ('SELECT', 'INSERT', 'UPDATE', 'DELETE'):
                assert test.sql(f"select has_table_privilege('{role}','academy.{table}','{priv}')") == 'f', (table, role, priv)
            test.sql(f"set role {role}; select * from academy.{table}", ok=False)

    # 2. Credit allocations against due invoices (including settlement & idempotent replay).
    due_inv_1 = uid()
    due_inv_2 = uid()
    test.sql(f"""
      insert into academy.platform_invoices(id,academy_id,subscription_id,amount,issued_on,due_on,
        period_start,period_end,created_by)
      values
        ('{due_inv_1}','{academy_a}','{subscription_id}',1000,'2027-03-02','2027-03-09','2027-03-15','2027-04-14','fixture'),
        ('{due_inv_2}','{academy_a}','{subscription_id}',2000,'2027-03-02','2027-03-09','2027-04-15','2027-05-14','fixture');
    """)

    cmd(academy_a, 'prepaid_apply_credit',
        {'creditSettlementId': credit_settlement_id, 'targetInvoiceId': due_inv_1, 'amount': 1000},
        subject='user_owner', ok=False)
    cmd(academy_a, 'prepaid_apply_credit',
        {'creditSettlementId': credit_settlement_id, 'targetInvoiceId': due_inv_1, 'amount': 2301},
        ok=False)

    alloc_op = uid()
    alloc = cmd(academy_a, 'prepaid_apply_credit',
                {'creditSettlementId': credit_settlement_id, 'targetInvoiceId': due_inv_1, 'amount': 1000},
                operation=alloc_op)
    assert alloc['amount'] == 1000 and alloc['remainingCredit'] == 1300
    assert alloc['invoiceSettled'] is True and alloc['settlementId'] is not None
    assert cmd(academy_a, 'prepaid_apply_credit',
               {'creditSettlementId': credit_settlement_id, 'targetInvoiceId': due_inv_1, 'amount': 1000},
               operation=alloc_op) == alloc
    assert test.sql(f"select count(*) from academy.platform_credit_allocations where credit_settlement_id='{credit_settlement_id}'") == '1'
    assert test.sql(f"select count(*) from academy.platform_settlements where invoice_id='{due_inv_1}' and credit_allocation_id='{alloc['id']}'") == '1'

    # Settled invoice and over-allocation beyond remaining credit (1300) are refused.
    cmd(academy_a, 'prepaid_apply_credit',
        {'creditSettlementId': credit_settlement_id, 'targetInvoiceId': due_inv_1, 'amount': 100},
        ok=False)
    cmd(academy_a, 'prepaid_apply_credit',
        {'creditSettlementId': credit_settlement_id, 'targetInvoiceId': due_inv_2, 'amount': 1301},
        ok=False)
    partial_alloc = cmd(academy_a, 'prepaid_apply_credit',
                        {'creditSettlementId': credit_settlement_id, 'targetInvoiceId': due_inv_2, 'amount': 500})
    assert partial_alloc['invoiceSettled'] is False and partial_alloc['settlementId'] is None
    assert partial_alloc['remainingCredit'] == 800

    # 3. Manual refunds against remaining credit (800) and refusal of excess.
    cmd(academy_a, 'prepaid_record_refund',
        {'sourceType': 'overpayment_credit', 'creditSettlementId': credit_settlement_id, 'invoiceId': None,
         'amount': 500, 'method': 'bank_transfer', 'reference': 'REFUND-EX30-OWNER', 'reason': 'Unauthorized'},
        subject='user_owner', ok=False)
    cmd(academy_a, 'prepaid_record_refund',
        {'sourceType': 'overpayment_credit', 'creditSettlementId': credit_settlement_id, 'invoiceId': None,
         'amount': 801, 'method': 'bank_transfer', 'reference': 'REFUND-EX30-EXCESS', 'reason': 'Too large'},
        ok=False)
    refund_op = uid()
    refund = cmd(academy_a, 'prepaid_record_refund',
                 {'sourceType': 'overpayment_credit', 'creditSettlementId': credit_settlement_id, 'invoiceId': None,
                  'amount': 500, 'method': 'bank_transfer', 'reference': 'REFUND-EX30-1', 'reason': 'Overpayment returned'},
                 operation=refund_op)
    assert refund['status'] == 'recorded' and refund['amount'] == 500 and refund['method'] == 'bank_transfer'
    assert cmd(academy_a, 'prepaid_record_refund',
               {'sourceType': 'overpayment_credit', 'creditSettlementId': credit_settlement_id, 'invoiceId': None,
                'amount': 500, 'method': 'bank_transfer', 'reference': 'REFUND-EX30-1', 'reason': 'Overpayment returned'},
               operation=refund_op) == refund
    assert test.sql(f"select academy.x30_credit_remaining('{credit_settlement_id}')") == '300'
    cmd(academy_a, 'prepaid_record_refund',
        {'sourceType': 'overpayment_credit', 'creditSettlementId': credit_settlement_id, 'invoiceId': None,
         'amount': 301, 'method': 'instapay', 'reference': 'REFUND-EX30-EXCESS-2', 'reason': 'Exceeds remaining'},
        ok=False)

    # 4. Platform finance summary returns non-null separated totals and MRR.
    ctx(None, 'platform_finance_summary', 'user_owner', ok=False)
    ctx(academy_a, 'platform_finance_summary', 'user_owner', ok=False)
    for summary in (ctx(None, 'platform_finance_summary'), ctx(academy_a, 'platform_finance_summary')):
        for key in ('invoicedTotal', 'confirmedCashTotal', 'appliedToInvoicesTotal',
                    'unappliedCreditRemaining', 'refundedTotal', 'mrr'):
            assert summary[key] is not None, (key, summary)
        for mrr_key in ('activeSubscriptions', 'activeMrr', 'cancelledPendingMrr', 'netMrr'):
            assert summary['mrr'][mrr_key] is not None, (mrr_key, summary['mrr'])
    summary_a = ctx(academy_a, 'platform_finance_summary')
    assert summary_a['unappliedCreditRemaining'] == 300
    assert summary_a['refundedTotal'] == 500
    assert summary_a['creditAllocatedTotal'] == 1500
    assert summary_a['invoicedTotal'] > summary_a['appliedToInvoicesTotal']
    assert summary_a['confirmedCashTotal'] != summary_a['invoicedTotal']

    # 5. Retention lifecycle transition (active -> read_only, illegal active -> deleted) + owner export in read_only.
    cmd(academy_a, 'platform_advance_retention', {'nextState': 'deleted', 'effectiveOn': '2027-03-02'}, ok=False)
    cmd(academy_a, 'platform_advance_retention', {'nextState': 'read_only', 'effectiveOn': '2027-03-02'},
        subject='user_owner', ok=False)
    ro_op = uid()
    ro = cmd(academy_a, 'platform_advance_retention', {'nextState': 'read_only', 'effectiveOn': '2027-03-02'},
             operation=ro_op)
    assert ro['previousState'] == 'active' and ro['state'] == 'read_only'
    assert cmd(academy_a, 'platform_advance_retention', {'nextState': 'read_only', 'effectiveOn': '2027-03-02'},
               operation=ro_op) == ro
    assert ctx(academy_a, 'owner_export_status', 'user_owner')['retention']['state'] == 'read_only'

    cmd(academy_a, 'owner_request_export', {'scopes': ['players']}, subject='user_other_owner', ok=False)
    exp_op = uid()
    exported = cmd(academy_a, 'owner_request_export', {'scopes': ['players', 'billing', 'players']},
                   subject='user_owner', operation=exp_op)
    assert exported['status'] == 'queued' and set(exported['scopes']) == {'players', 'billing'}
    assert cmd(academy_a, 'owner_request_export', {'scopes': ['players', 'billing', 'players']},
               subject='user_owner', operation=exp_op) == exported
    export_status = ctx(academy_a, 'owner_export_status', 'user_owner')
    assert export_status['exports'] and export_status['exports'][0]['id'] == exported['id']
    print('PASS EX-30 Phase 2 credit allocations, manual refunds, finance summary, export in read-only, retention transitions and dunning RLS')


def verify_phases_345(test, academy_a, uid):
    test.sql((MIGRATIONS / '20261213120000_ex30_email_verification_and_notifications.sql').read_text())
    test.sql((MIGRATIONS / '20261214120000_ex30_payment_adapters_paymob_whop.sql').read_text())

    # 1. RLS enabled + zero anon/authenticated privileges on Phases 3-5 tables.
    for table in (
        'platform_email_verifications',
        'platform_notification_log',
        'platform_provider_subscriptions',
        'platform_webhook_events',
    ):
        assert test.sql(f"select relrowsecurity from pg_class where oid='academy.{table}'::regclass") == 't', table
        for role in ('anon', 'authenticated'):
            for priv in ('SELECT', 'INSERT', 'UPDATE', 'DELETE'):
                assert test.sql(f"select has_table_privilege('{role}','academy.{table}','{priv}')") == 'f', (table, role, priv)
            test.sql(f"set role {role}; select * from academy.{table}", ok=False)

    # 2. Phase 3: Verified email token gating for safe demo conversion.
    demo = json.loads(test.sql(
        "select public.x30_create_demo('Phase 3 Demo','phase3@example.invalid',null)",
        'user_platform',
    ))
    demo_academy = demo['academyId']
    token_hash = hashlib.sha256(b'ex30-phase3-conversion-token').hexdigest()

    # Conversion must fail before a token is issued and verified.
    test.sql(
        f"select public.x30_convert_demo_v2('{demo_academy}','{token_hash}','Converted Clean Academy','en','football','{uid()}')",
        'user_platform',
        ok=False,
    )

    issue_op = uid()
    issued = json.loads(test.sql(
        f"select public.x30_demo_issue_verification_v1('{demo_academy}','demo_convert','phase3@example.invalid','{token_hash}','{issue_op}')",
        'user_platform',
    ))
    assert issued['purpose'] == 'demo_convert' and issued['verificationId']

    # Unconfirmed token still fails conversion.
    test.sql(
        f"select public.x30_convert_demo_v2('{demo_academy}','{token_hash}','Converted Clean Academy','en','football','{uid()}')",
        'user_platform',
        ok=False,
    )

    confirmed = json.loads(test.sql(
        f"select public.x30_demo_confirm_verification_v1('{demo_academy}','{token_hash}')",
        'user_platform',
    ))
    assert confirmed['verified'] is True and confirmed['verificationId'] == issued['verificationId']

    convert_op = uid()
    converted = json.loads(test.sql(
        f"select public.x30_convert_demo_v2('{demo_academy}','{token_hash}','Converted Clean Academy','en','football','{convert_op}')",
        'user_platform',
    ))
    assert converted['accountType'] == 'free' and converted['setupComplete'] is False
    new_academy_id = converted['newAcademyId']
    assert test.sql(f"select account_type from academy.academies where id='{new_academy_id}'") == 'free'
    assert test.sql(f"select setup_complete from academy.academies where id='{new_academy_id}'") == 'f'
    assert test.sql(f"select consumed_at is not null from academy.platform_email_verifications where id='{issued['verificationId']}'") == 't'

    # Idempotent replay with same operation returns same newAcademyId; new operation with consumed token fails.
    replayed = json.loads(test.sql(
        f"select public.x30_convert_demo_v2('{demo_academy}','{token_hash}','Converted Clean Academy','en','football','{convert_op}')",
        'user_platform',
    ))
    assert replayed == converted and replayed['newAcademyId'] == new_academy_id
    test.sql(
        f"select public.x30_convert_demo_v2('{demo_academy}','{token_hash}','Converted Clean Academy','en','football','{uid()}')",
        'user_platform',
        ok=False,
    )

    # 3. Phases 4 & 5: Invoice issuer defaults and webhook ingestion guards.
    assert test.sql("select count(*) from academy.platform_invoices where issued_by <> 'academyos_manual'") == '0'
    payload_hash = hashlib.sha256(b'{"type":"payment.succeeded"}').hexdigest()
    sub_ext_id = 'mem_whop_sub_001'

    test.sql(
        f"set role authenticated; select academy.x30_ingest_provider_webhook('whop','test','evt_role_check','payment.succeeded','{academy_a}','{sub_ext_id}','2027-03-10T12:00:00Z','{payload_hash}')",
        ok=False,
    )

    processed = json.loads(test.sql(
        f"select academy.x30_ingest_provider_webhook('whop','test','evt_whop_1','payment.succeeded','{academy_a}','{sub_ext_id}','2027-03-10T12:00:00Z','{payload_hash}')"
    ))
    assert processed['status'] == 'processed' and processed['reviewReason'] is None

    duplicate = json.loads(test.sql(
        f"select academy.x30_ingest_provider_webhook('whop','test','evt_whop_1','payment.succeeded','{academy_a}','{sub_ext_id}','2027-03-10T12:00:00Z','{payload_hash}')"
    ))
    assert duplicate['status'] == 'ignored_duplicate' and duplicate['id'] == processed['id']

    out_of_order = json.loads(test.sql(
        f"select academy.x30_ingest_provider_webhook('whop','test','evt_whop_older','payment.succeeded','{academy_a}','{sub_ext_id}','2027-03-09T12:00:00Z','{payload_hash}')"
    ))
    assert out_of_order['status'] == 'review_required' and out_of_order['reviewReason'] == 'out_of_order_event_timestamp'

    chargeback = json.loads(test.sql(
        f"select academy.x30_ingest_provider_webhook('paymob','test','evt_paymob_cb_1','chargeback.created','{academy_a}','998877','2027-03-11T12:00:00Z','{payload_hash}')"
    ))
    assert chargeback['status'] == 'review_required' and chargeback['reviewReason'] == 'chargeback_requires_assessment'

    print('PASS EX-30 Phases 3-5 verified demo conversion, email/webhook RLS, Paymob/Whop out-of-order and chargeback guards')


def verify_e2e_wiring(test, academy_a, uid):
    test.sql((MIGRATIONS / '20261215120000_ex30_e2e_wiring_exports_webhooks_cron.sql').read_text())
    test.sql((MIGRATIONS / '20261216120000_ex30_cron_billing_reminders.sql').read_text())
    test.sql((MIGRATIONS / '20261217120000_ex30_fix_export_payload_columns.sql').read_text())

    # 1. Request an 8-scope export job via owner_request_export and build real export payload as Academy Owner.
    all_scopes = ['players', 'guardians', 'attendance', 'schedules', 'billing', 'staff', 'notes', 'media_manifest']
    export_job = json.loads(test.sql(
        f"select public.x23_command_v1('{academy_a}','{uid()}','owner_request_export',"
        + "'" + json.dumps({'scopes': all_scopes}) + "'::jsonb)",
        'user_owner',
    ))
    export_id = export_job['id']
    test.sql(
        f"select public.x30_build_export_payload_v1('{academy_a}','{export_id}')",
        'user_other_owner',
        ok=False,
    )
    export_payload = json.loads(test.sql(
        f"select public.x30_build_export_payload_v1('{academy_a}','{export_id}')",
        'user_owner',
    ))
    assert {'exportId', 'academyId', 'scopes', 'data'} <= set(export_payload), export_payload
    assert export_payload['exportId'] == export_id
    assert export_payload['academyId'] == academy_a
    assert set(all_scopes) <= set(export_payload['scopes']), export_payload['scopes']
    assert set(all_scopes) <= set(export_payload['data']), export_payload['data']
    assert {'invoices', 'settlements', 'refunds'} <= set(export_payload['data']['billing'])
    assert test.sql(f"select status from academy.platform_export_jobs where id='{export_id}'") == 'ready'

    # 2. Platform Owner catalog provider ID mapping + 42501 check for non-platform callers.
    catalog_id = test.sql("select id from academy.platform_catalog_versions order by id limit 1")
    assert catalog_id
    test.sql(
        f"select public.x30_set_catalog_provider_ids_v1('{catalog_id}',4242,'plan_whop_sandbox_01','{uid()}')",
        'user_owner',
        ok=False,
    )
    test.sql(
        f"do $$ begin perform public.x30_set_catalog_provider_ids_v1('{catalog_id}',4242,'plan_whop_sandbox_01','{uid()}'); "
        "raise exception 'expected 42501'; exception when sqlstate '42501' then null; end $$",
        'user_owner',
    )
    cat_op = uid()
    mapped = json.loads(test.sql(
        f"select public.x30_set_catalog_provider_ids_v1('{catalog_id}',4242,'plan_whop_sandbox_01','{cat_op}')",
        'user_platform',
    ))
    assert mapped == {
        'action': 'catalog_set_provider_ids',
        'catalogId': catalog_id,
        'paymobPlanId': 4242,
        'whopPlanId': 'plan_whop_sandbox_01',
    }
    assert json.loads(test.sql(
        f"select public.x30_set_catalog_provider_ids_v1('{catalog_id}',4242,'plan_whop_sandbox_01','{cat_op}')",
        'user_platform',
    )) == mapped
    assert test.sql(
        f"select paymob_plan_id::text || '|' || coalesce(whop_plan_id,'') "
        f"from academy.platform_catalog_versions where id='{catalog_id}'"
    ) == '4242|plan_whop_sandbox_01'

    # 3. Service-role webhook ingestion & atomic invoice settlement + idempotent duplicate replay.
    whop_event_id = f'evt_whop_e2e_{uid()}'
    whop_sub_id = f'mem_whop_e2e_{uid()}'
    whop_hash = hashlib.sha256(b'{"type":"payment.succeeded","e2e":true}').hexdigest()
    webhook_query = (
        "select public.x30_service_ingest_webhook_v1("
        f"'whop','test','{whop_event_id}','payment.succeeded','{academy_a}',"
        f"'{whop_sub_id}','cus_whop_e2e_01','plan_whop_sandbox_01',100000,"
        f"'2027-03-15T12:00:00Z','{whop_hash}')"
    )
    test.sql(f"set role authenticated; {webhook_query}", ok=False)
    webhook_res = json.loads(test.sql(webhook_query))
    assert webhook_res['status'] == 'processed', webhook_res
    assert webhook_res['settlementId'] is not None, webhook_res
    assert test.sql(
        "select i.issued_by from academy.platform_settlements s "
        "join academy.platform_invoices i on i.id=s.invoice_id "
        f"where s.id='{webhook_res['settlementId']}'"
    ) == 'whop'

    replay_res = json.loads(test.sql(webhook_query))
    assert replay_res['status'] == 'ignored_duplicate', replay_res
    assert replay_res['settlementId'] is None, replay_res

    # 4. Service-role commercial lifecycle cron.
    test.sql("set role authenticated; select public.x30_run_commercial_lifecycle_cron_v1()", ok=False)
    cron_res = json.loads(test.sql("select public.x30_run_commercial_lifecycle_cron_v1()"))
    for key in ('expiredExports', 'purgedProofs', 'heldDemos', 'deletedDemos', 'advancedRetention'):
        assert isinstance(cron_res[key], int) and not isinstance(cron_res[key], bool), (key, cron_res)

    print('PASS EX-30 E2E wiring: export payload download, catalog provider IDs, webhook DB settlement and lifecycle cron')



