"""Select one AcademyOS task from disk. The default command is read-only."""
import argparse
from pathlib import Path
import subprocess
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent / 'apex'))
import status
from closure import finish


def route(record, active):
    if record['State'] == 'complete':
        return (
            f"ROUTE EX | {active['work_id']} / {active['delivery_batch']} | {active['scope']}\n"
            "Read docs/06-delivery/continue-academyos.md and the active evidence before acting.\n"
            f"Evidence: {active['evidence']}\nDependencies: {active['dependency_gate']}\n"
            f"Next: {active['development_next_action']}"
        )
    if record['State'] == 'blocked':
        return (
            f"ROUTE BLOCKED | Apex {record['Step']}\n"
            f"Dependency: {record['Next action']}\n"
            "Continue independent authorized Apex work only. Keep the handoff open."
        )
    return (
        f"ROUTE APEX | Phase {record['Phase']} | {record['Step']}\n"
        "Read APEX-START.md and docs/07-handoff/apex-current-checkpoint.md.\n"
        f"EX position held: {active['work_id']} / {active['delivery_batch']}\n"
        f"Next: {record['Next action']}"
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--finish-apex', metavar='REPORT', help='At verified 11.8 only, freeze the Apex handoff')
    parser.add_argument('--refresh-map', action='store_true', help='Refresh offline experience exports before routing')
    args = parser.parse_args()
    if args.refresh_map:
        subprocess.run([sys.executable, '-B', str(status.ROOT / 'scripts/design/experience_map.py')], check=True)
    record, active, note, _ = status.inspect_checkout()
    if args.finish_apex is not None:
        finish(status.ROOT, status.CHECKPOINT, note, record, args.finish_apex)
        record, active, _, _ = status.inspect_checkout()
    print(route(record, active))


if __name__ == '__main__':
    try:
        main()
    except (OSError, KeyError, ValueError, TypeError, subprocess.CalledProcessError) as error:
        sys.exit(f'RECONCILE: {error}')
