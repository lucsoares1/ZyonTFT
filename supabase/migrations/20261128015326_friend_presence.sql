create table zyon_private.app_presence (
  user_id uuid not null references public.zyon_profiles(user_id) on delete cascade,
  client_id uuid not null,
  seen_at timestamptz not null,
  primary key (user_id, client_id)
);
alter table zyon_private.app_presence enable row level security;
revoke all on zyon_private.app_presence from public, anon, authenticated;

create function zyon_private.social_presence(p_client_id uuid, p_active boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  checked_at timestamptz := statement_timestamp();
  cutoff timestamptz := checked_at - interval '40 seconds';
  snapshot jsonb;
  friends jsonb;
begin
  if me is null or p_client_id is null or p_active is null then
    raise exception 'Sessão inválida.';
  end if;

  if not p_active then
    delete from zyon_private.app_presence where user_id = me and client_id = p_client_id;
    return null;
  end if;

  delete from zyon_private.app_presence where user_id = me and seen_at <= cutoff;
  insert into zyon_private.app_presence as presence (user_id, client_id, seen_at)
    select user_id, p_client_id, checked_at from public.zyon_profiles where user_id = me
    on conflict (user_id, client_id) do update set seen_at = excluded.seen_at
    where presence.seen_at < excluded.seen_at - interval '8 seconds';

  snapshot := public.zyon_social_snapshot();
  select coalesce(jsonb_agg(entry.value || jsonb_build_object('online', exists (
    select 1 from zyon_private.app_presence as presence
    where presence.user_id = (entry.value #>> '{profile,user_id}')::uuid
      and presence.seen_at > cutoff
  )) order by entry.ordinality), '[]'::jsonb)
  into friends
  from jsonb_array_elements(snapshot->'friends') with ordinality as entry(value, ordinality);
  return jsonb_set(snapshot, '{friends}', friends);
end;
$$;
revoke all on function zyon_private.social_presence(uuid, boolean) from public, anon;
grant execute on function zyon_private.social_presence(uuid, boolean) to authenticated;

create function public.zyon_social_presence(p_client_id uuid, p_active boolean)
returns jsonb language sql security invoker set search_path = '' as $$
  select zyon_private.social_presence(p_client_id, p_active);
$$;
revoke all on function public.zyon_social_presence(uuid, boolean) from public, anon;
grant execute on function public.zyon_social_presence(uuid, boolean) to authenticated;
