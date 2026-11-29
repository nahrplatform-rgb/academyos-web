"""Exercise the launch migration and signed operations in the populated EX-30 database."""
import json
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS = ROOT / 'supabase/migrations'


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
    cycle_op = uid()
    next_cycle = cmd(academy_a, 'prepaid_cycle', {'view': 'owner'}, operation=cycle_op)
    assert cmd(academy_a, 'prepaid_cycle', {'view': 'owner'}, operation=cycle_op) == next_cycle
    upcoming = scope(academy_a)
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
