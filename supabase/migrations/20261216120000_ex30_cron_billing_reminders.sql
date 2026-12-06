-- EX-30 Phase 3 completion: Daily cron billing reminders & notification log RPCs.
-- Strict service_role-only execution; client roles remain completely revoked.

create function public.x30_list_due_reminders_v1() returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='15s' set lock_timeout='5s' as $$
declare
  now_ts timestamptz := academy.x23_now();
  today date := (now_ts at time zone 'UTC')::date;
  items jsonb;
begin
  with candidates as (
    -- 1. Coverage expiring in 7 days or 1 day (based on latest settled non-superseded invoice period_end).
    select
      s.academy_id,
      coalesce(nullif(btrim(bs.billing_name), ''), a.name) as academy_name,
      'coverage_expiring'::text as template_key,
      lower(btrim(bs.billing_email)) as recipient_email,
      'en'::text as locale,
      ('coverage_expiring:' || s.academy_id::text || ':' || pt.paid_through::text || ':' || (pt.paid_through - today)::text) as dedupe_key,
      null::date as due_on,
      pt.paid_through as period_end,
      coalesce(pv.price, 0)::bigint as amount_minor
    from academy.platform_subscriptions s
    join academy.academies a on a.id = s.academy_id
    join academy.platform_billing_settings bs on bs.academy_id = s.academy_id
    left join academy.platform_plan_versions pv on pv.id = s.plan_id
    cross join lateral (
      select max(i.period_end) as paid_through
      from academy.platform_invoices i
      join academy.platform_settlements ps on ps.invoice_id = i.id
      where i.subscription_id = s.id
        and i.superseded_at is null
    ) pt
    where coalesce(bs.billing_reminders, false) = true
      and lower(btrim(bs.billing_email)) ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
      and a.account_type <> 'demo'
      and not exists (
        select 1 from academy.platform_retention_schedules rs
        where rs.academy_id = a.id and rs.state = 'deleted'
      )
      and pt.paid_through is not null
      and (pt.paid_through - today) in (1, 7)

    union all

    -- 2. Open unpaid invoices due within 3 days (or overdue).
    select
      i.academy_id,
      coalesce(nullif(btrim(bs.billing_name), ''), a.name) as academy_name,
      'invoice_due'::text as template_key,
      lower(btrim(bs.billing_email)) as recipient_email,
      'en'::text as locale,
      ('invoice_due:' || i.id::text || ':' || i.due_on::text) as dedupe_key,
      i.due_on,
      i.period_end,
      greatest(
        i.amount - coalesce((
          select sum(al.amount)
          from academy.platform_credit_allocations al
          where al.target_invoice_id = i.id
        ), 0),
        0
      )::bigint as amount_minor
    from academy.platform_invoices i
    join academy.academies a on a.id = i.academy_id
    join academy.platform_billing_settings bs on bs.academy_id = i.academy_id
    where i.superseded_at is null
      and a.account_type <> 'demo'
      and not exists (
        select 1 from academy.platform_retention_schedules rs
        where rs.academy_id = a.id and rs.state = 'deleted'
      )
      and coalesce(bs.billing_reminders, false) = true
      and lower(btrim(bs.billing_email)) ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
      and i.due_on <= today + 3
      and not exists (
        select 1 from academy.platform_settlements ps where ps.invoice_id = i.id
      )
      and i.amount > coalesce((
        select sum(al.amount)
        from academy.platform_credit_allocations al
        where al.target_invoice_id = i.id
      ), 0)
  ),
  bounded as (
    select c.*
    from candidates c
    where not exists (
      select 1 from academy.platform_notification_log nl where nl.dedupe_key = c.dedupe_key
    )
    order by coalesce(c.due_on, c.period_end) asc, c.academy_id asc, c.dedupe_key asc
    limit 50
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'academyId', b.academy_id,
        'academyName', b.academy_name,
        'templateKey', b.template_key,
        'recipientEmail', b.recipient_email,
        'locale', b.locale,
        'dedupeKey', b.dedupe_key,
        'dueOn', b.due_on,
        'periodEnd', b.period_end,
        'amountMinor', b.amount_minor
      )
    ),
    '[]'::jsonb
  ) into items
  from bounded b;

  return items;
end;
$$;

create function public.x30_record_notification_v1(
  p_academy_id uuid,
  p_template_key text,
  p_recipient_hash text,
  p_provider_message_id text,
  p_status text,
  p_dedupe_key text
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='15s' set lock_timeout='5s' as $$
declare
  inserted_count integer := 0;
begin
  if p_status not in ('queued', 'sent', 'failed') then
    raise exception 'Invalid notification status' using errcode = '22023';
  end if;
  if p_recipient_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid recipient hash' using errcode = '22023';
  end if;

  insert into academy.platform_notification_log (
    academy_id,
    template_key,
    recipient_hash,
    provider_message_id,
    status,
    dedupe_key
  )
  values (
    p_academy_id,
    left(btrim(p_template_key), 80),
    p_recipient_hash,
    nullif(btrim(coalesce(p_provider_message_id, '')), ''),
    p_status,
    left(btrim(p_dedupe_key), 200)
  )
  on conflict (dedupe_key) do nothing;

  get diagnostics inserted_count = row_count;
  return jsonb_build_object('recorded', inserted_count > 0);
end;
$$;

revoke all on function
  public.x30_list_due_reminders_v1(),
  public.x30_record_notification_v1(uuid, text, text, text, text, text)
  from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function
      public.x30_list_due_reminders_v1(),
      public.x30_record_notification_v1(uuid, text, text, text, text, text)
      to service_role;
  end if;
end $$;
