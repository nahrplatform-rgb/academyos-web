import json
import runpy
import subprocess
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
from uuid import UUID

def verify(rpc, sql):
    academy, player, link = (f'10000000-0000-4000-8000-0000000000{x}' for x in ('01','03','09'))
    foreign = '10000000-0000-4000-8000-000000000099'
    sql(f"insert into academy.academies(id,name) values ('{foreign}','Synthetic foreign academy')")
    sql(f"update academy.academies set timezone='Africa/Cairo' where id='{academy}'")

    bills = []
    for month in range(1,4):
        bill = str(UUID(int=100+month))
        bills.append(bill)
        period = f'2026-{month:02}-01'
        sql(f"""insert into academy.billing_entries(id,academy_id,player,link,kind,amount,posted_on,period,due_on)
          values ('{bill}','{academy}','{player}','{link}','bill',100000,'{period}','{period}','{period}');
          insert into academy.player_direct_entries(academy_id,player_id,kind,amount_minor,reference,posted_on,due_on,created_by)
          values ('{academy}','{player}','charge',100000,'R1-DIRECT','{period}','{period}','synthetic_r0')""")

    def denied(call, message):
        try:
            call()
        except RuntimeError as error:
            assert message in str(error), str(error)
        else:
            raise AssertionError(f'Expected {message}')

    def family_command(op, action, payload):
        return rpc('f21_command_v1', f"'{academy}','{player}','{link}','{UUID(int=op)}','{action}','{json.dumps(payload)}'::jsonb")

    def direct(op, kind, amount):
        method = "'cash'" if kind == 'receipt' else "'ledger'"
        return rpc('b21_direct_entry_v2', f"'{academy}','{UUID(int=op)}','{player}','{kind}',{amount},{method},'R1-MIXED-{op}','Synthetic test'")

    def family():
        return rpc('f21_statement_v1', f"'{academy}','{link}'")

    def report():
        rows = rpc('b21_direct_report_v1',f"'{academy}','2026-01-01','2099-01-01'")
        return next(row for row in rows if row['player_id'] == player)

    def desk():
        context = rpc('b21_desk_context_v1', f"'{academy}'")
        return next(row for row in context['players'] if row['id'] == player)

    def reconcile(label, expected_family, expected_direct, expected_due, expected_oldest):
        statement = family()
        direct_row = report()
        player_row = desk()
        actual = (statement['totals']['due'], direct_row['balance'], player_row['due_minor'], player_row['due_on'])
        expected = (expected_family, expected_direct, expected_due, expected_oldest)
        print(f'{label} expected={expected} actual={actual}; direct oldest={direct_row["oldest"]}', flush=True)
        assert actual == expected
        return statement, direct_row

    reconcile('Opening mixed obligations', 300000, 300000, 600000, '2026-01-01')
    family_payload = {'amount':200000,'received':'2026-02-15','method':'cash','reference':'R1-FAMILY',
                      'allocations':[{'bill':bill,'amount':100000} for bill in bills[:2]]}
    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(family_command, 201, 'receipt', family_payload)
        second = pool.submit(family_command, 201, 'receipt', family_payload)
        family_receipt = second.result()
        assert first.result() == family_receipt
    assert rpc('f21_operation_v1',f"'{academy}','{player}','{link}','{UUID(int=201)}'") == family_receipt
    denied(lambda: family_command(201,'receipt',{**family_payload,'amount':200001}), 'Original intent conflicts')
    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(direct, 202, 'receipt', 200000)
        second = pool.submit(direct, 202, 'receipt', 200000)
        direct_receipt = second.result()
        assert first.result() == direct_receipt
    assert rpc('b21_direct_operation_v1',f"'{academy}','{UUID(int=202)}',false") == {'state':'committed','receipt':direct_receipt}
    denied(lambda: direct(202,'receipt',200001),'Direct entry operation conflict')
    _, row = reconcile('January and February settled',100000,100000,200000,'2026-03-01')
    assert row['oldest']=='2026-03-01'

    family_command(203, 'receipt', {'amount':35000,'received':'2026-03-15','method':'cash','reference':'R1-FAMILY-PARTIAL',
                                  'allocations':[{'bill':bills[2],'amount':35000}]})
    direct(204,'receipt',35000)
    reconcile('March partially settled',65000,65000,130000,'2026-03-01')
    family_command(205,'credit',{'bill':bills[2],'amount':15000,'reason':'Synthetic family credit'})
    direct(206,'credit',15000)
    statement, row = reconcile('March reduced by credits',50000,50000,100000,'2026-03-01')
    assert row['received']==235000 and row['credited']==15000
    assert statement['totals']=={'due':50000,'unapplied':0,'net':335000}
    assert sql(f"select count(*)||':'||sum(amount) from academy.billing_entries where id='{family_receipt['id']}'").strip()=='1:200000'
    assert sql(f"select count(*)||':'||sum(amount_minor) from academy.player_direct_entries where id='{direct_receipt['id']}'").strip()=='1:200000'
    denied(lambda: rpc('f21_statement_v1',f"'{foreign}','{link}'"),'Access denied')
    denied(lambda: rpc('b21_direct_report_v1',f"'{foreign}','2026-01-01','2099-01-01'"),'Access denied')
    root = Path(__file__).resolve().parents[2]
    def check_report():
        subprocess.run([root/'node_modules/.bin/tsx',root/'scripts/stabilization/reconcile.ts'],
                       input=json.dumps(dict(statement=statement,direct=row,link=link,player=player)),
                       text=True, check=True)
    check_report()
    direct(207,'credit',75000)
    statement, row = reconcile('Direct surplus stays unapplied',50000,-25000,50000,'2026-03-01')
    check_report()
    subprocess.run(['node',root/'scripts/stabilization/test_direct_entry_browser.mjs','--signed-snapshot'],
                   input=json.dumps(desk()), text=True, check=True)

    def toggle(op, enabled):
        return rpc('b21_set_self_pay_v1',f"'{academy}','{UUID(int=op)}','{player}',{str(enabled).lower()}")
    original = toggle(208, True)
    assert desk()['self_pay_enabled'] is True
    toggle(209, False)
    assert toggle(208, True) == original
    assert desk()['self_pay_enabled'] is False, 'stale retry reverted a newer payer choice'
    denied(lambda: toggle(208, False), 'Self-pay operation conflict')
    assert sql(f"select count(*) from academy.audit_events where academy_id='{academy}' and operation_id='{UUID(int=208)}'").strip()=='1'
    assert family()==statement and report()==row
    print('PASS self-pay toggles preserve both ledgers and newer payer choice')

    verify_post_payment_link(rpc, sql, denied, root, academy, foreign, link)


def verify_post_payment_link(rpc, sql, denied, root, academy, foreign, other_link):
    player = '10000000-0000-4000-8000-000000000004'
    owner = 'owner'
    guardian = 'linked_guardian'
    subject = f'user_synthetic_r0_{guardian}'
    recipient = 'linked-guardian@example.invalid'
    invitation = UUID(int=212)
    token = 'c' * 64
    token_hash = sha256(token.encode()).hexdigest()
    boundary = runpy.run_path(str(root/'scripts/onboarding/test_boundary.py'))['Boundary']()

    def direct_entry(op, kind, method):
        return rpc('b21_direct_entry_v2',
                   f"'{academy}','{UUID(int=op)}','{player}','{kind}',100000,'{method}','R1-LINK-{op}','Synthetic test'")

    def direct_report():
        rows = rpc('b21_direct_report_v1', f"'{academy}','2026-01-01','2099-01-01'")
        return next(item for item in rows if item['player_id'] == player)

    def direct_history():
        return sql(f"select jsonb_agg(to_jsonb(e) order by e.id) from academy.player_direct_entries e where academy_id='{academy}' and player_id='{player}'")

    assert sql(f"select count(*) from academy.guardian_links where academy_id='{academy}' and player_id='{player}'").strip() == '0'
    direct_entry(210, 'charge', 'ledger')
    direct_receipt = direct_entry(211, 'receipt', 'cash')
    paid_report, paid_history = direct_report(), direct_history()
    assert (paid_report['balance'], paid_report['lifetime']) == (0, 300000), paid_report

    appoint = f"'{academy}','{UUID(int=213)}','appoint','{invitation}','{player}','{recipient}','{token_hash}'"
    denied(lambda: rpc('g3_command_v1', appoint, 'guardian'), 'Access denied')
    pending = rpc('g3_command_v1', appoint)
    assert pending == {'invitation_id': str(invitation), 'version': 1, 'state': 'pending'}
    assert rpc('g3_command_v1', appoint) == pending

    def accept(action='accept', email=recipient):
        proof = boundary.proof(str(invitation), token, subject=subject, email=email)
        return rpc('g3_invitation_v1', f"'{invitation}','{token}',{proof},'{action}','{UUID(int=214)}'", guardian)

    denied(lambda: accept(email='unrelated@example.invalid'), 'Access denied')
    accepted = accept()
    linked = accepted['link_id']
    assert accepted['accepted'] is True and accepted['academy_id'] == academy
    assert accept('reconcile') == accepted
    assert accept() == accepted
    assert sql(f"select count(*) from academy.guardian_links where invitation_id='{invitation}'").strip() == '1'
    assert rpc('g3_links_v1', f"'{academy}',null,'{linked}'", guardian)['items'][0]['id'] == linked

    def linked_statement(role=guardian, tenant=academy):
        return rpc('f21_statement_v1', f"'{tenant}','{linked}'", role)

    denied(linked_statement, 'Access denied')
    prefix = f"'{academy}','{player}','{linked}'"

    def command(op, act, payload):
        return rpc('f21_command_v1', f"{prefix},'{UUID(int=op)}','{act}','{json.dumps(payload)}'::jsonb")

    command(215, 'grant', {'enabled': True})
    empty = linked_statement()
    assert empty['player'] == player and empty['items'] == [] and empty['total'] == 0
    assert empty['totals'] == {'due': 0, 'unapplied': 0, 'net': 0}
    command(216, 'assign', {'start': '2026-04-01', 'end': '2026-04-30', 'amount': 35000})
    preview = rpc('f21_preview_v1', f"{prefix},'2026-04-01'")
    issued = command(217, 'issue', {'month': '2026-04-01', 'review': preview['review']})
    family = linked_statement()
    assert family['totals'] == {'due': 35000, 'unapplied': 0, 'net': 0}
    assert [(item['id'], item['kind'], item['amount']) for item in family['items']] == [(issued['id'], 'bill', 35000)]

    denied(lambda: linked_statement('guardian'), 'Access denied')
    denied(lambda: linked_statement(tenant=foreign), 'Access denied')
    denied(lambda: rpc('f21_statement_v1', f"'{academy}','{other_link}'", guardian), 'Access denied')
    denied(lambda: rpc('b21_direct_report_v1', f"'{academy}','2026-01-01','2099-01-01'", guardian), 'Access denied')
    denied(lambda: rpc('b21_direct_operation_v1', f"'{academy}','{UUID(int=211)}',false", guardian), 'Access denied')
    assert rpc('b21_direct_operation_v1', f"'{academy}','{UUID(int=211)}',false", owner) == {
        'state': 'committed', 'receipt': direct_receipt
    }
    assert direct_entry(211, 'receipt', 'cash') == direct_receipt
    assert direct_report() == paid_report
    assert direct_history() == paid_history
    print('PASS post-payment Guardian linking: direct paid history unchanged, new family due 35000, unrelated Guardian, foreign tenant and direct receipt access denied')

    verify_payment_proof_and_refund(rpc, sql, denied, academy, foreign, player, linked, guardian)


def verify_payment_proof_and_refund(rpc, sql, denied, academy, foreign, player, link, guardian):
    def submit(op, amount=35000, role=guardian, tenant=academy):
        return rpc('b21_submit_proof_v1',
                   f"'{tenant}','{UUID(int=op)}','{player}','{link}','instapay',{amount},'R1-PROOF','',''", role)

    def review(op, decision='approved', role='owner', tenant=academy):
        return rpc('b21_review_proof_v1',
                   f"'{tenant}','{UUID(int=op)}','{proof_id}','{decision}','Synthetic test'", role)

    def statement():
        return rpc('f21_statement_v1', f"'{academy}','{link}'", guardian)

    def direct_report():
        return next(row for row in rpc('b21_direct_report_v1', f"'{academy}','2026-01-01','2099-01-01'")
                    if row['player_id'] == player)

    def refund(amount=25000, role='owner', tenant=academy):
        return rpc('b21_direct_entry_v2',
                   f"'{tenant}','{UUID(int=220)}','{player}','refund',{amount},'cash','R1-REFUND','Synthetic test'", role)

    def capture_denial(call):
        try:
            return call()
        except RuntimeError as error:
            if 'conflict' not in str(error).lower():
                raise
            return None

    discrepancies = []
    baseline = statement()
    direct_before = direct_report()
    denied(lambda: submit(218, role='guardian'), 'Access denied')
    denied(lambda: submit(218, tenant=foreign), 'Access denied')
    with ThreadPoolExecutor(max_workers=2) as pool:
        pending_first = pool.submit(submit, 218)
        pending_second = pool.submit(submit, 218)
        pending, retried = pending_first.result(), pending_second.result()
    proof_id = pending['id']
    assert pending['status'] == 'pending'
    assert statement() == baseline and direct_report() == direct_before
    if retried != pending:
        discrepancies.append('same submit UUID returned distinct proofs')
    if capture_denial(lambda: submit(218, amount=36000)) is not None:
        discrepancies.append('same submit UUID accepted changed amount')

    denied(lambda: review(219, role=guardian), 'Access denied')
    denied(lambda: review(219, tenant=foreign), 'Access denied')
    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(review, 219)
        second = pool.submit(review, 219)
        responses = [first.result(), second.result()]
    approved = next(response for response in responses if response.get('status') == 'approved')
    posted_id = approved['posted_entry_id']
    assert submit(218) == pending
    assert review(222)['error'] == 'already_reviewed'
    assert sql(f"select count(*) from academy.family_payment_proofs where academy_id='{academy}' and reference='R1-PROOF'").strip() == '1'
    if any(response != approved for response in responses) or review(219) != approved:
        discrepancies.append('approval replay did not return the original approval response')
    if capture_denial(lambda: review(219, decision='rejected')) is not None:
        discrepancies.append('approval UUID did not reject a changed decision as a conflict')

    family = statement()
    assert [item for item in family['items'] if item['kind'] == 'bill'] == baseline['items']
    receipts = [item for item in family['items'] if item['kind'] == 'receipt']
    assert [(item['id'], item['amount']) for item in receipts] == [(posted_id, 35000)]
    assert sql(f"select count(*) from academy.audit_events where action='billing.payment_proof_approved' and operation_id='{UUID(int=219)}'").strip() == '1'
    assert direct_report() == direct_before
    assert family['totals']['net'] == 35000
    print(f'PASS one family proof approval posted one receipt; family due/unapplied={family["totals"]["due"]}/{family["totals"]["unapplied"]}; direct account unchanged')

    denied(lambda: refund(role=guardian), 'Access denied')
    denied(lambda: refund(tenant=foreign), 'Access denied')
    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(refund)
        second = pool.submit(refund)
        refund_receipt = first.result()
        assert second.result() == refund_receipt
    assert rpc('b21_direct_operation_v1', f"'{academy}','{UUID(int=220)}',false") == {
        'state': 'committed', 'receipt': refund_receipt,
    }
    assert refund() == refund_receipt
    denied(lambda: refund(amount=25001), 'Direct entry operation conflict')
    assert sql(f"select count(*)||':'||sum(amount_minor) from academy.player_direct_entries where academy_id='{academy}' and player_id='{player}' and kind='refund' and reference='R1-REFUND'").strip() == '1:25000'
    after = direct_report()
    assert (after['balance'], after['refunded'], after['lifetime']) == (25000, 25000, direct_before['lifetime'])
    assert statement() == family
    print('PASS direct refund replay and recovery: one 25000 refund, original receipt total and family statement unchanged')

    for discrepancy in discrepancies:
        print(f'FAIL payment proof recovery: {discrepancy}', flush=True)
    assert not discrepancies, 'Payment proof recovery contract failed'
