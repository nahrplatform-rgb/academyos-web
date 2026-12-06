-- Wave 1: Per-user synced Apex Signature Appearance Studio preferences.
-- RLS-hardened and scoped strictly to academy.verified_subject().

create table academy.user_appearance_preferences (
  subject text primary key check (char_length(btrim(subject)) between 1 and 200),
  schema_version integer not null default 1 check (schema_version = 1),
  active_appearance jsonb not null check (jsonb_typeof(active_appearance) = 'object'),
  saved_appearances jsonb not null default '[]'::jsonb
    check (jsonb_typeof(saved_appearances) = 'array' and jsonb_array_length(saved_appearances) <= 24),
  updated_at timestamptz not null default now()
);

alter table academy.user_appearance_preferences enable row level security;
revoke all on table academy.user_appearance_preferences from public, anon, authenticated;

create function public.x_appearance_get_v1()
returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='5s' set lock_timeout='2s' as $$
declare
  subject_id text;
  row_data academy.user_appearance_preferences;
begin
  subject_id := academy.verified_subject();
  select * into row_data
    from academy.user_appearance_preferences p
   where p.subject = subject_id;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'schemaVersion', row_data.schema_version,
    'activeAppearance', row_data.active_appearance,
    'savedAppearances', row_data.saved_appearances,
    'updatedAt', row_data.updated_at
  );
end $$;

create function public.x_appearance_save_v1(p_active jsonb, p_saved jsonb)
returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='5s' set lock_timeout='2s' as $$
declare
  subject_id text;
  row_data academy.user_appearance_preferences;
begin
  subject_id := academy.verified_subject();
  if p_active is null or jsonb_typeof(p_active) <> 'object' or octet_length(p_active::text) > 4096 then
    raise exception 'Invalid active appearance payload' using errcode = '22023';
  end if;
  if p_saved is null or jsonb_typeof(p_saved) <> 'array' or jsonb_array_length(p_saved) > 24 or octet_length(p_saved::text) > 24576 then
    raise exception 'Invalid saved appearances payload' using errcode = '22023';
  end if;

  insert into academy.user_appearance_preferences (
    subject,
    schema_version,
    active_appearance,
    saved_appearances,
    updated_at
  )
  values (
    subject_id,
    1,
    p_active,
    p_saved,
    now()
  )
  on conflict (subject) do update
    set active_appearance = excluded.active_appearance,
        saved_appearances = excluded.saved_appearances,
        updated_at = now()
  returning * into row_data;

  return jsonb_build_object(
    'schemaVersion', row_data.schema_version,
    'activeAppearance', row_data.active_appearance,
    'savedAppearances', row_data.saved_appearances,
    'updatedAt', row_data.updated_at
  );
end $$;

revoke all on function
  public.x_appearance_get_v1(),
  public.x_appearance_save_v1(jsonb, jsonb)
  from public, anon;

grant execute on function
  public.x_appearance_get_v1(),
  public.x_appearance_save_v1(jsonb, jsonb)
  to authenticated;

-- Register new authenticated RPCs in academy.verified_subject() allowlist.
do $$
declare definition text := pg_get_functiondef('academy.verified_subject()'::regprocedure);
begin
  if strpos(definition, '|x_appearance_get_v1|') = 0 then
    if strpos(definition, '|x23_context_v1|') = 0 then
      raise exception 'Unexpected signed gateway allowlist';
    end if;
    execute replace(
      definition,
      '|x23_context_v1|',
      '|x_appearance_get_v1|x_appearance_save_v1|x23_context_v1|'
    );
  end if;
end $$;
