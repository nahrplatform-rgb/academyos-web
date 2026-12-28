"""Synthetic signed privacy lifecycle on the upgraded working-day database."""
from uuid import uuid4


def verify(rpc, academy):
    link = "'10000000-0000-4000-8000-000000000009'"

    def call(role, action, args, op=None):
        return rpc(f'p26_{action}_v1', f"{academy},'{op or uuid4()}',{args}", role)

    op = uuid4()
    args = f"{link},'access_export','Synthetic'"
    try:
        call('owner', 'submit', args)
    except RuntimeError as error:
        assert 'Access denied' in str(error)
    else:
        raise AssertionError('Owner submitted for an unrelated Guardian')
    request = call('guardian', 'submit', args, op)
    assert len(request['subsystems']) == 6
    assert call('guardian', 'submit', args, op) == request
    assert call('guardian', 'submit', args.replace('Synthetic','Changed'), op)['error'] == 'conflict'
    target = f"'{request['id']}',{request['version']}"
    assert call('guardian','withdraw',target)['status'] == 'withdrawn'
    assert call('owner','decide',target + ",'approved'")['error'] == 'stale'
    request = call('guardian', 'submit', args)
    rid = request['id']

    def decide(state):
        return call('owner','decide',f"'{rid}',{request['version']},'{state}','Synthetic decision'")

    request = decide('in_review')
    request = decide('approved')
    assert decide('completed')['error'] == 'subsystems_incomplete'
    for item in request['subsystems']:
        if item['status'] == 'pending':
            request = call('owner','subsystem_update',
                           f"'{rid}','{item['subsystem']}','verified','Disposable fixture check'")
    request = decide('completed')
    assert request['status'] == 'completed' and request['completedAt']
    assert decide('in_review')['error'] == 'invalid_state'
    print('PASS privacy submit, replay, conflict, withdrawal, stale decision, six subsystem gates, completion')
