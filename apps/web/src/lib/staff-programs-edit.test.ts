import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { trainerRequest, TrainerInputError } from './trainers';
import { programsRequest, ProgramInputError } from './programs';
import { gatewayRequest } from './onboarding-gateway';

const ACADEMY = '11111111-1111-4111-8111-111111111111';
const INVITATION = '22222222-2222-4222-8222-222222222222';
const PROGRAM = '33333333-3333-4333-8333-333333333333';
const PLAYER = '44444444-4444-4444-8444-444444444444';
const OP = '55555555-5555-4555-8555-555555555555';

describe('Staff & Programs Editability Validators & Gateway', () => {
  it('validates coach staff-details and update-profile with 7 granular permissions', () => {
    const details = trainerRequest({ action: 'staff-details', academy: ACADEMY, invitation: INVITATION });
    assert.equal(details.rpc, 't4_staff_details_v1');
    assert.equal(details.mutating, false);

    const update = trainerRequest({
      action: 'update-profile',
      academy: ACADEMY,
      op: OP,
      invitation: INVITATION,
      name: 'Coach Tarek',
      phone: '+201001234567',
      specialty: 'U14 Goalkeepers',
      bio: 'CAF C licensed coach.',
      active: true,
      permissions: {
        can_record_attendance: true,
        can_evaluate_players: true,
        can_view_phone_numbers: false,
        can_send_group_notices: true,
        can_view_reports: false,
        can_manage_events: false,
        can_invite_players: false,
      },
    });
    assert.equal(update.rpc, 't4_update_profile_v1');
    assert.equal(update.mutating, true);

    assert.throws(
      () =>
        trainerRequest({
          action: 'update-profile',
          academy: ACADEMY,
          op: OP,
          invitation: INVITATION,
          name: 'Coach Tarek',
          active: true,
          permissions: { unknown_perm: true },
        }),
      TrainerInputError,
    );
  });

  it('validates program update and waitlist actions', () => {
    const upd = programsRequest({
      action: 'update',
      academy: ACADEMY,
      op: OP,
      program: PROGRAM,
      name: 'U12 Elite Football',
      active: true,
      default_capacity: 24,
      notes: 'Main turf pitch A',
    });
    assert.equal(upd.rpc, 'p5_update_v1');
    assert.equal(upd.mutating, true);

    assert.throws(
      () =>
        programsRequest({
          action: 'update',
          academy: ACADEMY,
          op: OP,
          program: PROGRAM,
          name: 'U12',
          active: true,
          default_capacity: 999,
          notes: '',
        }),
      ProgramInputError,
    );

    const list = programsRequest({ action: 'waitlist-list', academy: ACADEMY, program: PROGRAM });
    assert.equal(list.rpc, 'p5_waitlist_list_v1');
    assert.equal(list.mutating, false);

    const add = programsRequest({
      action: 'waitlist-manage',
      academy: ACADEMY,
      op: OP,
      program: PROGRAM,
      act: 'add',
      player: PLAYER,
      entry: null,
      note: 'Prefers evening slot',
    });
    assert.equal(add.rpc, 'p5_waitlist_manage_v1');

    const arch = programsRequest({ action: 'archive', academy: ACADEMY, op: OP, program: PROGRAM, archived: true });
    assert.equal(arch.rpc, 'p5_archive_v1');
    assert.equal(arch.mutating, true);

    const del = programsRequest({ action: 'delete', academy: ACADEMY, op: OP, program: PROGRAM });
    assert.equal(del.rpc, 'p5_delete_v1');
    assert.equal(del.mutating, true);
    assert.equal(add.mutating, true);
  });

  it('registers all 5 new RPCs in onboarding-gateway with exact read/write classification', () => {
    for (const r of ['t4_staff_details_v1', 'p5_waitlist_list_v1']) {
      assert.equal(gatewayRequest(`https://snpphkenmvmhpjstbeul.supabase.co/rest/v1/rpc/${r}`, { method: 'POST' }).mutating, false);
    }
    for (const w of ['t4_update_profile_v1', 'p5_update_v1', 'p5_waitlist_manage_v1']) {
      assert.equal(gatewayRequest(`https://snpphkenmvmhpjstbeul.supabase.co/rest/v1/rpc/${w}`, { method: 'POST' }).mutating, true);
    }
  });
});
