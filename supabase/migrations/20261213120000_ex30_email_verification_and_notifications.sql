-- EX-30 Phase 3: Server-side email verification tokens for demo conversion/reauth,
-- commercial notification delivery log, and safe x30_convert_demo_v2.

create table academy.platform_email_verifications (
  id uuid primary key default gen_random_uuid(),
  purpose text not null check (purpose in ('demo_reauth', 'demo_convert')),
  demo_academy_id uuid not null references academy.academies(id),
  email_normalized text not null check (char_length(email_normalized) between 3 and 200),
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null,
  verified_at timestamptz,
  consumed_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  created_by text not null,
  created_at timestamptz not null default now()
);
create index platform_email_verifications_demo_idx
  on academy.platform_email_verifications(demo_academy_id, created_at desc);
alter table academy.platform_email_verifications enable row level security;
revoke all on table academy.platform_email_verifications from public, anon, authenticated;

create table academy.platform_notification_log (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid references academy.academies(id),
  template_key text not null check (char_length(template_key) between 1 and 80),
  recipient_hash text not null check (recipient_hash ~ '^[a-f0-9]{64}$'),
  provider_message_id text,
  status text not null check (status in ('queued', 'sent', 'failed')),
  dedupe_key text not null unique check (char_length(dedupe_key) between 1 and 200),
  created_at timestamptz not null default now()
);
create index platform_notification_log_academy_idx
  on academy.platform_notification_log(academy_id, created_at desc);
alter table academy.platform_notification_log enable row level security;
revoke all on table academy.platform_notification_log from public, anon, authenticated;

-- Ensure platform_demo_conversions exists and is RLS-hardened.
create table if not exists academy.platform_demo_conversions (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references academy.platform_demo_prospects,
  demo_academy_id uuid not null references academy.academies,
  new_academy_id uuid not null references academy.academies,
  verified_email text not null,
  carried_name text,
  carried_language text,
  carried_sport text,
  converted_at timestamptz not null default now(),
  converted_by text not null
);
alter table academy.platform_demo_conversions enable row level security;
revoke all on table academy.platform_demo_conversions from public, anon, authenticated;

-- Issue a hashed, single-use 15-minute verification token for an active demo academy.
create function public.x30_demo_issue_verification_v1(
  p_demo_academy_id uuid,
  p_purpose text,
  p_email text,
  p_token_hash text,
  p_operation_id uuid
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare
  subject_id text;
  norm_email text;
  intent text;
  original academy.platform_commerce_operations;
  expires_at timestamptz;
  ver_id uuid;
  result jsonb;
begin
  subject_id := academy.verified_subject();
  if p_demo_academy_id is null or p_operation_id is null
    or p_purpose not in ('demo_reauth', 'demo_convert')
    or p_email is null or char_length(btrim(p_email)) not between 3 and 200
    or lower(btrim(p_email)) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid verification request' using errcode='22023';
  end if;

  -- Caller must be Platform Owner or an active member of this demo academy.
  begin
    perform academy.m1_platform();
  exception when sqlstate '42501' then
    if not exists (
      select 1 from academy.memberships m
      join academy.identities i on i.id = m.identity_id
       where m.academy_id = p_demo_academy_id
         and i.clerk_subject = subject_id
         and m.status = 'active'
    ) then
      raise exception 'Access denied' using errcode='42501';
    end if;
  end;

  if not exists (
    select 1 from academy.academies ac
    join academy.platform_demo_lifecycle dl on dl.academy_id = ac.id
     where ac.id = p_demo_academy_id
       and ac.account_type = 'demo'
       and dl.held_at is null
       and dl.deleted_at is null
  ) then
    raise exception 'Active demo academy required' using errcode='PT412';
  end if;

  norm_email := lower(btrim(p_email));
  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:' || subject_id || ':' || p_operation_id::text, 0));
  intent := encode(extensions.digest(jsonb_build_array(p_demo_academy_id, 'demo_issue_verification', p_purpose, norm_email)::text, 'sha256'), 'hex');
  select * into original from academy.platform_commerce_operations o where o.actor = subject_id and o.id = p_operation_id;
  if found then
    if original.academy_id is distinct from p_demo_academy_id or original.fingerprint is distinct from intent then
      raise exception 'Original intent conflicts' using errcode='23505';
    end if;
    return original.result;
  end if;

  expires_at := academy.x23_now() + interval '15 minutes';
  insert into academy.platform_email_verifications(
    purpose, demo_academy_id, email_normalized, token_hash, expires_at, created_by, created_at
  ) values (
    p_purpose, p_demo_academy_id, norm_email, p_token_hash, expires_at, subject_id, academy.x23_now()
  ) returning id into ver_id;

  result := jsonb_build_object(
    'verificationId', ver_id,
    'purpose', p_purpose,
    'expiresAt', expires_at
  );
  insert into academy.platform_commerce_operations values (subject_id, p_operation_id, p_demo_academy_id, intent, result);
  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
    values (subject_id, p_demo_academy_id, 'platform_commerce.demo_verification_issued', p_operation_id, result);
  return result;
end $$;

-- Confirm a hashed verification token before conversion.
create function public.x30_demo_confirm_verification_v1(
  p_demo_academy_id uuid,
  p_token_hash text
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare
  subject_id text;
  rec academy.platform_email_verifications;
begin
  subject_id := academy.verified_subject();
  if p_demo_academy_id is null or p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid verification token' using errcode='22023';
  end if;

  select * into rec from academy.platform_email_verifications v
   where v.demo_academy_id = p_demo_academy_id
     and v.token_hash = p_token_hash
   for update;

  if not found or rec.consumed_at is not null or rec.expires_at <= academy.x23_now() or rec.attempts >= 5 then
    raise exception 'Verification token is invalid or expired' using errcode='PT412';
  end if;

  update academy.platform_email_verifications
     set verified_at = coalesce(verified_at, academy.x23_now()),
         attempts = attempts + 1
   where id = rec.id;

  return jsonb_build_object(
    'verified', true,
    'verificationId', rec.id,
    'purpose', rec.purpose,
    'expiresAt', rec.expires_at
  );
end $$;

-- Safe demo-to-real-academy conversion requiring a server-verified, unconsumed email token.
create function public.x30_convert_demo_v2(
  p_demo_academy_id uuid,
  p_token_hash text,
  p_academy_name text,
  p_language text,
  p_sport text,
  p_operation_id uuid
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare
  subject_id text;
  intent text;
  original academy.platform_commerce_operations;
  ver academy.platform_email_verifications;
  prospect_id uuid;
  caller_identity_id uuid;
  new_academy_id uuid;
  clean_name text;
  result jsonb;
begin
  subject_id := academy.verified_subject();
  if p_demo_academy_id is null or p_operation_id is null
    or p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$'
    or p_academy_name is null or char_length(btrim(p_academy_name)) not between 2 and 120
    or p_academy_name ~ '[[:cntrl:]]'
    or p_language not in ('en', 'ar')
    or p_sport is null or char_length(btrim(p_sport)) not between 2 and 40 then
    raise exception 'Invalid conversion input' using errcode='22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:' || subject_id || ':' || p_operation_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:' || p_demo_academy_id::text, 0));
  clean_name := btrim(p_academy_name);
  intent := encode(extensions.digest(jsonb_build_array(p_demo_academy_id, 'convert_demo_v2', p_token_hash, clean_name, p_language, btrim(p_sport))::text, 'sha256'), 'hex');

  select * into original from academy.platform_commerce_operations o where o.actor = subject_id and o.id = p_operation_id;
  if found then
    if original.academy_id is distinct from p_demo_academy_id or original.fingerprint is distinct from intent then
      raise exception 'Original intent conflicts' using errcode='23505';
    end if;
    return original.result;
  end if;

  -- Require a verified, unconsumed, unexpired token for demo_convert on this demo academy.
  select * into ver from academy.platform_email_verifications v
   where v.demo_academy_id = p_demo_academy_id
     and v.purpose = 'demo_convert'
     and v.token_hash = p_token_hash
   for update;

  if not found or ver.verified_at is null or ver.consumed_at is not null or ver.expires_at <= academy.x23_now() then
    raise exception 'Verified email token required before conversion' using errcode='PT412';
  end if;

  if not exists (
    select 1 from academy.academies ac
    join academy.platform_demo_lifecycle dl on dl.academy_id = ac.id
     where ac.id = p_demo_academy_id
       and ac.account_type = 'demo'
       and dl.held_at is null
       and dl.deleted_at is null
       and dl.converted_at is null
  ) then
    raise exception 'Demo is not eligible for conversion' using errcode='PT412';
  end if;

  -- Consume token atomically.
  update academy.platform_email_verifications
     set consumed_at = academy.x23_now()
   where id = ver.id;

  -- Look up linked prospect from demo invitations; create if missing.
  select inv.prospect_id into prospect_id
    from academy.platform_demo_invitations inv
   where inv.academy_id = p_demo_academy_id
   limit 1;

  if prospect_id is null then
    insert into academy.platform_demo_prospects(name, email, created_by, created_at)
    values (clean_name, ver.email_normalized, subject_id, academy.x23_now())
    returning id into prospect_id;
  else
    update academy.platform_demo_prospects
       set email = ver.email_normalized
     where id = prospect_id;
  end if;

  -- Create a clean free academy (zero demo operational data copied).
  new_academy_id := gen_random_uuid();
  insert into academy.academies(id, name, timezone, setup_complete, account_type)
  values (new_academy_id, clean_name, 'Africa/Cairo', false, 'free');

  -- Grant active owner membership to the caller's identity if present in academy.identities.
  select i.id into caller_identity_id from academy.identities i where i.clerk_subject = subject_id;
  if caller_identity_id is not null then
    insert into academy.memberships(identity_id, academy_id, role, status)
    values (caller_identity_id, new_academy_id, 'owner', 'active');
  end if;

  insert into academy.platform_demo_conversions(
    prospect_id, demo_academy_id, new_academy_id, verified_email,
    carried_name, carried_language, carried_sport, converted_at, converted_by
  ) values (
    prospect_id, p_demo_academy_id, new_academy_id, ver.email_normalized,
    clean_name, p_language, btrim(p_sport), academy.x23_now(), subject_id
  );

  update academy.platform_demo_lifecycle
     set converted_at = academy.x23_now(),
         converted_academy_id = new_academy_id
   where academy_id = p_demo_academy_id;

  result := jsonb_build_object(
    'action', 'convert_demo',
    'demoAcademyId', p_demo_academy_id,
    'newAcademyId', new_academy_id,
    'accountType', 'free',
    'setupComplete', false
  );
  insert into academy.platform_commerce_operations values (subject_id, p_operation_id, p_demo_academy_id, intent, result);
  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
    values (subject_id, p_demo_academy_id, 'platform_commerce.convert_demo', p_operation_id, result);
  return result;
end $$;

revoke all on function
  public.x30_demo_issue_verification_v1(uuid, text, text, text, uuid),
  public.x30_demo_confirm_verification_v1(uuid, text),
  public.x30_convert_demo_v2(uuid, text, text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function
  public.x30_demo_issue_verification_v1(uuid, text, text, text, uuid),
  public.x30_demo_confirm_verification_v1(uuid, text),
  public.x30_convert_demo_v2(uuid, text, text, text, text, uuid)
  to authenticated;

-- Register new verified demo conversion RPCs in academy.verified_subject() allowlist.
do $$
declare definition text := pg_get_functiondef('academy.verified_subject()'::regprocedure);
begin
  if strpos(definition, '|x30_convert_demo_v2|') = 0 then
    if strpos(definition, '|x23_context_v1|') = 0 then
      raise exception 'Unexpected signed gateway allowlist';
    end if;
    execute replace(
      definition,
      '|x23_context_v1|',
      '|x30_demo_issue_verification_v1|x30_demo_confirm_verification_v1|x30_convert_demo_v2|x23_context_v1|'
    );
  end if;
end $$;
