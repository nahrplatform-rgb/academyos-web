"""Pack cases executed in the disposable signed-RPC PostgreSQL harness."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4


def verify(root, sql, rpc, academy, player):
    fixture = Path(__file__).with_name("session_pack_fixture.sql")
    sql(fixture.read_text())
    migration = next((root / "supabase/migrations").glob("*_r1_session_pack_attendance.sql"))
    family_player = "10000000-0000-4000-8000-000000000003"
    packs = [f"20000000-0000-4000-8000-{number:012d}" for number in range(1, 7)]

    def event(day):
        return sql(f"select id from academy.publication_events where day='{day}'").strip()

    def mark(session, status, version, target=player, op=None, **kwargs):
        reason = "'Synthetic correction'" if version else "null"
        return rpc("a10_mark_v1", f"'{academy}','{session}','{target}','{status}',{version},"
                   f"{reason},'2026-12-26T09:00:00Z','{op or uuid4()}'", **kwargs)

    def balances():
        return [int(count) for count in sql("select sessions_used from academy.player_subscriptions "
                                           "where id::text like '20000000-%' order by id").splitlines()]

    legacy = event("2026-12-26")
    assert mark(legacy, "present", 0, family_player)["version"] == 1
    assert mark(legacy, "absent", 1, family_player)["version"] == 2
    assert balances() == [0, 0, 0, 0, 0, 1], "baseline correction failed to restore a use"
    sql(migration.read_text())
    assert mark(legacy, "present", 2, family_player)["version"] == 3
    assert balances()[-1] == 1, "an unattributed legacy debit was posted again"

    outside = event("2026-11-01")
    assert mark(outside, "present", 0)["version"] == 1
    assert balances() == [0, 0, 0, 0, 0, 1]

    session = event("2026-12-27")
    op = uuid4()
    with ThreadPoolExecutor(max_workers=2) as pool:
        left = pool.submit(mark, session, "present", 0, op=op)
        right = pool.submit(mark, session, "present", 0, op=op)
        assert left.result() == right.result()
    assert balances() == [0, 0, 1, 0, 0, 1]
    assert mark(session, "absent", 0, op=op)["error"] == "conflict"
    assert mark(session, "absent", 1)["version"] == 2
    assert balances() == [0, 0, 0, 0, 0, 1]
    assert mark(session, "present", 2)["version"] == 3
    assert balances() == [0, 0, 1, 0, 0, 1]
    assert sql(f"select string_agg(outcome,',' order by attendance_version) "
               f"from academy.session_pack_attendance_history where event_id='{session}'").strip() == "consumed,reversed,consumed"

    other = event("2026-12-30")
    assert mark(other, "present", 0)["version"] == 1
    assert balances() == [0, 0, 2, 0, 0, 1]
    assert sql(f"select count(distinct program_id) from academy.session_pack_attendance_history "
               f"where subscription_id='{packs[2]}' and outcome='consumed'").strip() == "2"
    assert mark(other, "absent", 1)["version"] == 2
    assert balances() == [0, 0, 1, 0, 0, 1]
    assert sql(f"select status from academy.attendance_marks where event_id='{session}' and player_id='{player}'").strip() == 'present'
    print('PASS player-wide pack shared across two programs, independent reversal')
    sql(f"update academy.player_subscriptions set sessions_used=9 where id='{packs[2]}'")
    final = event("2026-12-28")
    assert mark(final, "present", 0)["version"] == 1
    assert balances()[2] == 10
    assert sql(f"select status from academy.player_subscriptions where id='{packs[2]}'").strip() == "expired"
    assert mark(final, "absent", 1)["version"] == 2
    assert balances()[2] == 9
    assert sql(f"select status from academy.player_subscriptions where id='{packs[2]}'").strip() == "active"
    assert mark(final, "present", 2)["version"] == 3
    assert balances()[2] == 10

    # Exercise the existing renewal RPC on the same subscription row.
    renewed = rpc("b21_manage_subscription_v1", f"'{academy}','{uuid4()}','{packs[2]}','renew'")
    assert renewed["pack_cycle"] == 2 and renewed["sessions_used"] == 0
    assert mark(final, "absent", 3)["version"] == 4
    assert mark(final, "present", 4)["version"] == 5
    assert balances() == [0, 0, 0, 0, 0, 1]
    assert sql(f"select count(*) from academy.session_pack_attendance_history where event_id='{final}' "
               f"and subscription_id='{packs[2]}' and pack_cycle=1 and outcome='cycle_closed'").strip() == "2"
    assert sql("select has_table_privilege('authenticated','academy.session_pack_attendance_history','select')").strip() == "f"
    print("Session pack expected/actual remaining: 9 → 10 → 9. Legacy history, date scope, overlap, "
          "freeze, final use, concurrent replay and stale-cycle corrections passed.")
