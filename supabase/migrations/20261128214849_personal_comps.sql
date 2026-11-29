create table public.zyon_personal_comps (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$'),
  revision uuid not null,
  plan jsonb,
  primary key (user_id, id),
  constraint zyon_personal_plan_shape check (
    plan is null or (
      jsonb_typeof(plan) = 'object'
      and plan->>'id' is not distinct from id
      and plan->>'style' is not distinct from 'Personalizada'
      and (jsonb_typeof(plan->'champions') = 'array') is true
      and octet_length(plan::text) <= 32768
    )
  )
);

alter table public.zyon_personal_comps enable row level security;
revoke all on public.zyon_personal_comps from public, anon, authenticated;
grant select, insert, update on public.zyon_personal_comps to authenticated;
create policy zyon_personal_comps_read on public.zyon_personal_comps
  for select to authenticated using (user_id = (select auth.uid()));
create policy zyon_personal_comps_insert on public.zyon_personal_comps
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy zyon_personal_comps_update on public.zyon_personal_comps
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.zyon_sync_personal_comps(owner_id uuid, changes jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  change jsonb;
  comp_id text;
  expected uuid;
  next_revision uuid;
  next_plan jsonb;
begin
  if me is null or owner_id is distinct from me then
    raise exception 'Conta incorreta para sincronizar os planos.';
  end if;
  if jsonb_typeof(changes) is distinct from 'array' then
    raise exception 'Lote inválido de composições.';
  end if;
  if jsonb_array_length(changes) > 50 then
    raise exception 'Lote inválido de composições.';
  end if;
  if jsonb_array_length(changes) > 0 then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(me::text, 718));
  end if;
  for change in select value from jsonb_array_elements(changes) loop
    comp_id := change->>'id';
    expected := (change->>'expected')::uuid;
    next_revision := (change->>'revision')::uuid;
    next_plan := nullif(change->'plan', 'null'::jsonb);
    if comp_id is null or next_revision is null or not (change ? 'plan') then
      raise exception 'Alteração de composição inválida.';
    end if;
    if expected is null then
      insert into public.zyon_personal_comps(user_id, id, revision, plan)
        values (me, comp_id, next_revision, next_plan)
        on conflict (user_id, id) do nothing;
    else
      update public.zyon_personal_comps
        set revision = next_revision, plan = next_plan
        where user_id = me and id = comp_id and revision = expected;
    end if;
  end loop;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'revision', revision, 'plan', plan) order by id)
    from public.zyon_personal_comps where user_id = me
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.zyon_sync_personal_comps(uuid,jsonb) from public, anon;
grant execute on function public.zyon_sync_personal_comps(uuid,jsonb) to authenticated;
