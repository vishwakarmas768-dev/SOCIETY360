-- Society 360° user management access model
alter table public.user_profiles add column if not exists email text;
create unique index if not exists user_profiles_email_lower_uidx on public.user_profiles (lower(email)) where email is not null;
create index if not exists society_memberships_society_user_idx on public.society_memberships (society_id,user_id);
create index if not exists society_memberships_user_status_idx on public.society_memberships (user_id,status);

create or replace function private.is_society_admin_of(target_society_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.society_memberships sm
    where sm.society_id = target_society_id and sm.user_id = (select auth.uid())
      and sm.role = 'society_admin'::public.membership_role
      and sm.status = 'active'::public.membership_status);
$$;
create or replace function private.shares_active_society(target_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.society_memberships mine
    join public.society_memberships theirs on theirs.society_id = mine.society_id
    where mine.user_id = (select auth.uid()) and mine.status = 'active'::public.membership_status
      and mine.role = 'society_admin'::public.membership_role
      and theirs.user_id = target_user_id and theirs.status <> 'suspended'::public.membership_status);
$$;
revoke all on function private.is_society_admin_of(uuid) from public, anon;
revoke all on function private.shares_active_society(uuid) from public, anon;
grant execute on function private.is_society_admin_of(uuid) to authenticated;
grant execute on function private.shares_active_society(uuid) to authenticated;
grant select on public.user_profiles to authenticated;
grant select, insert, update on public.society_memberships to authenticated;

drop policy if exists profile_read_self_or_platform_admin on public.user_profiles;
create policy profile_read_self_or_platform_admin on public.user_profiles for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_platform_super_admin()) or (select private.shares_active_society(user_id)));
drop policy if exists membership_read_self_or_platform_admin on public.society_memberships;
create policy membership_read_self_or_platform_admin on public.society_memberships for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_platform_super_admin()) or (select private.is_society_admin_of(society_id)));
drop policy if exists membership_insert_platform_admin on public.society_memberships;
create policy membership_insert_platform_admin on public.society_memberships for insert to authenticated
with check ((select private.is_platform_super_admin()));
drop policy if exists membership_update_platform_admin_or_society_admin on public.society_memberships;
create policy membership_update_platform_admin_or_society_admin on public.society_memberships for update to authenticated
using ((select private.is_platform_super_admin()) or (select private.is_society_admin_of(society_id)))
with check ((select private.is_platform_super_admin()) or (select private.is_society_admin_of(society_id)));
drop policy if exists society_read_membership_or_platform_admin on public.societies;
create policy society_read_membership_or_platform_admin on public.societies for select to authenticated
using ((select private.is_platform_super_admin()) or exists (
  select 1 from public.society_memberships sm where sm.society_id = societies.id
  and sm.user_id = (select auth.uid()) and sm.status = 'active'::public.membership_status));
