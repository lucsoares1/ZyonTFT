alter table public.zyon_profiles add column avatar_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('zyon-avatars', 'zyon-avatars', true, 196608, array['image/jpeg']);

create policy zyon_avatar_upload on storage.objects for insert to authenticated
with check (
  bucket_id = 'zyon-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and cardinality(storage.foldername(name)) = 1
  and storage.filename(name) ~ '^[0-9a-f-]{36}\.jpg$'
);

create policy zyon_avatar_delete on storage.objects for delete to authenticated
using (bucket_id = 'zyon-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy zyon_avatar_owner_select on storage.objects for select to authenticated
using (bucket_id = 'zyon-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create function public.zyon_update_profile(
  next_name text, next_handle text, replace_avatar boolean, next_avatar text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  old_path text;
  profile public.zyon_profiles;
begin
  if me is null then raise exception 'Entre na sua conta primeiro.'; end if;
  if next_name is null or char_length(btrim(next_name)) not between 2 and 32
     or next_handle is null or next_handle !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'Confira o nome e o nome de usuário.';
  end if;
  if replace_avatar and next_avatar is not null and (
    next_avatar !~ ('^' || me::text || '/[0-9a-f-]{36}\.jpg$')
    or not exists (select 1 from storage.objects where bucket_id = 'zyon-avatars' and name = next_avatar)
  ) then
    raise exception 'Não foi possível vincular a foto ao perfil.';
  end if;

  select avatar_path into old_path from public.zyon_profiles where user_id = me for update;
  update public.zyon_profiles set
    display_name = btrim(next_name),
    handle = next_handle,
    avatar_path = case when replace_avatar then next_avatar else avatar_path end
  where user_id = me
  returning * into profile;
  if not found then raise exception 'Perfil indisponível.'; end if;
  return jsonb_build_object('profile', to_jsonb(profile), 'previous_avatar', old_path);
exception
  when unique_violation then raise exception 'Esse nome de usuário já está em uso.';
end;
$$;

revoke all on function public.zyon_update_profile(text,text,boolean,text) from public, anon;
grant execute on function public.zyon_update_profile(text,text,boolean,text) to authenticated;
