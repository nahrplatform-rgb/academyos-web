-- Reuse existing audit receipts without copying sensitive proof details.
create index if not exists audit_payment_proof_operation on academy.audit_events(academy_id,actor,operation_id)
where action in ('billing.payment_proof_submitted','billing.payment_proof_approved','billing.payment_proof_rejected');

create or replace function public.b21_submit_proof_v1(
  a uuid, op uuid, p_player uuid, p_link uuid default null, p_method text default 'instapay',
  p_amount bigint default 0, p_ref text default '', p_note text default '', p_proof_url text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  is_owner boolean := false;
  gl academy.guardian_links;
  pk text := 'guardian';
  row_out academy.family_payment_proofs;
  prior uuid[];
begin
  perform academy.g3_lock(a);
  s := academy.verified_subject();
  if a is null or op is null or p_player is null
     or p_method is null or p_method not in ('instapay','vodafone_cash','cash','bank_transfer')
     or p_amount is null or p_amount not between 1 and 1000000000
     or p_ref is null or length(trim(p_ref)) not between 1 and 120
     or p_note is null or length(trim(p_note)) > 500
     or p_proof_url is null or length(trim(p_proof_url)) > 500 then
    raise exception 'Invalid payment proof' using errcode='22023';
  end if;

  begin
    perform academy.i2_owner(a);
    is_owner := true;
  exception when sqlstate '42501' then
    is_owner := false;
  end;

  if not is_owner then
    if p_link is null then raise exception 'Access denied' using errcode='42501'; end if;
    select l.* into gl
    from academy.guardian_links l
    join academy.guardian_people gp on gp.id = l.guardian_id and gp.academy_id = l.academy_id
    join academy.identities i on i.id = gp.identity_id
    where l.id = p_link and l.academy_id = a and l.player_id = p_player and l.state = 'active' and i.clerk_subject = s;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
    pk := 'guardian';
  else
    if not exists (select 1 from academy.players where id = p_player and academy_id = a) then
      raise exception 'Access denied' using errcode='42501';
    end if;
    pk := case when p_link is null then 'self' else 'guardian' end;
  end if;

  if p_link is not null and not exists (
    select 1 from academy.guardian_links l join academy.billing_accounts ba on ba.link=l.id
    where l.id=p_link and l.academy_id=a and l.player_id=p_player and l.state='active'
      and ba.academy_id=a and ba.player=p_player and ba.enabled
  ) then raise exception 'Access denied' using errcode='42501'; end if;

  -- The academy lock serializes retries. Recover historical operations only
  -- when a single matching proof exists. Never guess among duplicate proofs.
  select array_agg((e.details->>'proof_id')::uuid) into prior
  from academy.audit_events e
  where e.academy_id=a and e.actor=s and e.operation_id=op
    and e.action in ('billing.payment_proof_submitted','billing.payment_proof_approved','billing.payment_proof_rejected');
  if prior is not null then
    select fp.* into row_out from academy.family_payment_proofs fp
      where fp.id=prior[1] and fp.academy_id=a and fp.submitted_by=s and fp.player_id=p_player
        and fp.guardian_link_id is not distinct from p_link and fp.method=p_method
        and fp.amount_minor=p_amount and fp.reference=trim(p_ref) and fp.note=trim(p_note)
        and fp.proof_url=trim(p_proof_url) and cardinality(prior)=1
        and exists (select 1 from academy.audit_events e where e.academy_id=a and e.actor=s
          and e.operation_id=op and e.action='billing.payment_proof_submitted');
    if not found then raise exception 'Proof submission conflict' using errcode='40001'; end if;
    -- Replay the original submission even if review has since completed.
    return to_jsonb(row_out) || jsonb_build_object('status','pending','review_note','',
      'reviewed_by',null,'reviewed_at',null,'posted_entry_id',null);
  end if;

  insert into academy.family_payment_proofs(
    academy_id, player_id, guardian_link_id, payer_kind, submitted_by,
    method, amount_minor, reference, note, proof_url
  ) values (
    a, p_player, p_link, pk, s,
    p_method, p_amount, trim(p_ref), trim(p_note), trim(p_proof_url)
  ) returning * into row_out;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.payment_proof_submitted', op, jsonb_build_object('proof_id', row_out.id, 'player_id', p_player, 'method', p_method, 'amount_minor', p_amount));
  return to_jsonb(row_out);
end $$;

create or replace function public.b21_review_proof_v1(
  a uuid, op uuid, p_proof uuid, p_decision text, p_note text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  pr academy.family_payment_proofs;
  prior uuid[];
  entry_id uuid := null;
  target_link uuid := null;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_proof is null or p_decision is null or p_decision not in ('approved','rejected')
     or p_note is null or length(trim(p_note)) > 500 then
    raise exception 'Invalid proof review' using errcode='22023';
  end if;

  select * into pr from academy.family_payment_proofs where id = p_proof and academy_id = a for update;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  -- The academy lock serializes retries. Recover historical operations only
  -- when a single matching proof exists. Never guess among duplicate proofs.
  select array_agg((e.details->>'proof_id')::uuid) into prior
  from academy.audit_events e
  where e.academy_id=a and e.actor=s and e.operation_id=op
    and e.action in ('billing.payment_proof_submitted','billing.payment_proof_approved','billing.payment_proof_rejected');
  if prior is not null then
    if cardinality(prior)<>1 or prior[1] is distinct from p_proof or pr.reviewed_by is distinct from s
       or pr.status<>p_decision or pr.review_note<>trim(p_note)
       or not exists (select 1 from academy.audit_events e where e.academy_id=a and e.actor=s
         and e.operation_id=op and e.action='billing.payment_proof_' || p_decision) then
      raise exception 'Proof review conflict' using errcode='40001';
    end if;
    return to_jsonb(pr);
  end if;
  if pr.status <> 'pending' then
    return jsonb_build_object('error', 'already_reviewed', 'proof', to_jsonb(pr));
  end if;

  if p_decision = 'approved' then
    target_link := pr.guardian_link_id;
    -- A self-pay receipt must stay direct even after Guardian linking.
    if pr.payer_kind='guardian' then
      if not exists (select 1 from academy.billing_accounts ba join academy.guardian_links l on l.id=ba.link
        where ba.link=target_link and ba.academy_id=a and ba.player=pr.player_id and ba.enabled
          and l.state='active' and l.academy_id=a and l.player_id=pr.player_id) then
        raise exception 'Access denied' using errcode='42501';
      end if;
      insert into academy.billing_entries(academy_id, player, link, kind, amount, posted_on, detail, method)
      values (
        a, pr.player_id, target_link, 'receipt', pr.amount_minor, current_date,
        pr.method || ': ' || pr.reference,
        case when pr.method = 'cash' then 'cash' else 'bank' end
      ) returning id into entry_id;
    else
      -- Self-pay or Desk-billed player without Guardian FK: post to player_direct_entries.
      insert into academy.player_direct_entries(academy_id, player_id, kind, amount_minor, method, reference, note, created_by)
      values (a, pr.player_id, 'receipt', pr.amount_minor, pr.method, pr.reference, pr.note, s);
    end if;
  end if;

  update academy.family_payment_proofs
     set status = p_decision,
         review_note = trim(p_note),
         reviewed_by = s,
         reviewed_at = clock_timestamp(),
         posted_entry_id = entry_id
   where id = p_proof
   returning * into pr;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.payment_proof_' || p_decision, op, jsonb_build_object('proof_id', p_proof, 'player_id', pr.player_id, 'posted_entry_id', entry_id));
  return to_jsonb(pr);
end $$;
