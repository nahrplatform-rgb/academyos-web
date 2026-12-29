"""Signed self-pay subscription lifecycle on a disposable upgrade database."""
from concurrent.futures import ThreadPoolExecutor
from uuid import UUID


def verify(rpc, sql, academy, player):
    a = academy.strip("'")
    plan, offer = UUID(int=301), UUID(int=302)
    sql(f"""insert into academy.billing_catalog_plans(id,academy_id,name,kind,amount,created_by)
      values ('{plan}','{a}','R1 monthly','monthly_plan',100000,'synthetic');
      insert into academy.billing_offers(id,academy_id,name,discount_type,discount_value,created_by)
      values ('{offer}','{a}','R1 discount','percent',10,'synthetic')""")
    # Opt the two historic fixtures out of this synthetic renewal window.
    for n in (1, 2):
        legacy = f'a000000{n}-0000-4000-8000-000000000002'
        rpc('b21_manage_subscription_v1', f"'{a}','{UUID(int=320+n)}','{legacy}','toggle_auto_renew',null,false")
    rpc('b21_set_self_pay_v1',f"'{a}','{UUID(int=303)}','{player}',true")

    def twice(fn):
        with ThreadPoolExecutor(max_workers=2) as pool:
            first, second = pool.submit(fn), pool.submit(fn)
            result = first.result()
            assert result == second.result(), 'retry changed original result'
            return result

    def assign():
        return rpc('b21_assign_subscription_v1',f"'{a}','{UUID(int=304)}','{player}','{plan}','self','2028-02-01',null,'{offer}'")

    sub = twice(assign)
    assert (sub['ends_on'], sub['amount_minor']) == ('2028-02-29',90000)
    sid = sub['id']
    rpc('b21_manage_subscription_v1',f"'{a}','{UUID(int=305)}','{sid}','toggle_auto_renew',null,true")

    def freeze(op, flag):
        return rpc('b21_freeze_subscription_v1',f"'{a}','{UUID(int=op)}','{sid}',{flag},'2028-02-10','2028-02-29','Test'")

    def renew(op):
        return rpc('b21_bulk_renew_due_v1',f"'{a}','{UUID(int=op)}','2028-02-29'")

    frozen = freeze(306,'true')
    assert frozen['status']=='frozen' and renew(307)['renewed_count']==0
    assert freeze(308,'false')['status']=='active'
    assert freeze(306,'true')==frozen
    assert twice(lambda: renew(309))=={'as_of':'2028-02-29','renewed_count':1,'total_charged':90000}
    assert renew(310)['renewed_count']==0
    assert assign()==sub
    assert sql(f"select starts_on||':'||ends_on from academy.player_subscriptions where id='{sid}'").strip()=='2028-03-01:2028-03-31'
    assert sql(f"select count(*)||':'||sum(amount_minor) from academy.player_direct_entries where player_id='{player}' and note like 'R1 monthly%'").strip()=='2:180000'
    print('PASS discounted opening charge, leap February, freeze, resume, stale retry, bulk renewal and March boundaries')

    import json
    family_player = player
    link = sql(f"select link from academy.billing_accounts where player='{player}' and enabled").strip()
    prefix = f"'{a}','{family_player}','{link}'"
    def direct_count():
        return sql(f"select count(*) from academy.player_direct_entries where player_id='{family_player}'")
    before = direct_count()
    family = twice(lambda: rpc('b21_assign_subscription_v1',
                  f"'{a}','{UUID(int=311)}','{family_player}','{plan}','guardian','2028-04-16',null,null"))
    assert family['guardian_link_id']==link
    preview = rpc('f21_preview_v1',f"{prefix},'2028-04-01'")
    assert preview['amount']==50000 and family['ends_on']=='2028-04-30'
    payload = json.dumps(dict(month='2028-04-01', review=preview['review']))
    rpc('f21_command_v1',f"{prefix},'{UUID(int=312)}','issue','{payload}'::jsonb")
    assert direct_count()==before
    rpc('b21_manage_subscription_v1',f"'{a}','{UUID(int=313)}','{sid}','toggle_auto_renew',null,false")
    result = twice(lambda: rpc('b21_bulk_renew_due_v1',f"'{a}','{UUID(int=314)}','2028-04-30'"))
    assert result['renewed_count']==1 and result['total_charged']==0
    assert rpc('f21_preview_v1',f"{prefix},'2028-05-01'")['amount']==100000
    assert direct_count()==before
    print('PASS authorized Guardian monthly assignment, family bill and renewal without direct double charge')

    def cancel():
        return rpc('b21_manage_subscription_v1',f"'{a}','{UUID(int=315)}','{family['id']}','cancel'")
    cancelled = twice(cancel)
    assert not cancelled['auto_renew'] and cancelled['status']=='active' and cancelled['ends_on']=='2028-05-31'
    assert rpc('b21_bulk_renew_due_v1',f"'{a}','{UUID(int=316)}','2028-05-31'")['renewed_count']==0
    retained = sql(f"select starts_on||':'||ends_on||':'||status||':'||auto_renew from academy.player_subscriptions where id='{family['id']}'").strip()
    assert retained=='2028-05-01:2028-05-31:active:false', retained
    assert rpc('f21_preview_v1',f"{prefix},'2028-05-01'")['amount']==100000
    assert sql(f"select amount from academy.billing_entries where player='{player}' and period='2028-04-01' and kind='bill'").strip()=='50000'
    assert direct_count()==before
    print('PASS April 16 proration, May renewal, end-of-period cancellation and preserved April bill')
