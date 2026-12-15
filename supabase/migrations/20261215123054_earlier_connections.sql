-- Identify mutual connections across both versions of the old app. A suggestion never creates a friendship.
create or replace function geo.import_status() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=geo.require_user(); identity_row geo.early_identities;
begin
  select e.* into identity_row from geo.early_identities e join auth.users a on a.id=u
    where e.person=u or (e.verified_source and e.person is null and e.linked_at is null and a.email_confirmed_at is not null
      and e.email_digest=sha256(convert_to(lower(btrim(a.email)),'UTF8'))) order by e.person nulls last limit 1;
  if not found then return null; end if;
  return jsonb_build_object('linked',identity_row.person is not null,
    'count',(select count(*) from geo.early_notes where firebase_uid=identity_row.firebase_uid),
    'old_handle',(select original_handle from geo.early_profiles where firebase_uid=identity_row.firebase_uid order by updated_at desc limit 1),
    'contacts',case when identity_row.person=u then coalesce((select jsonb_agg(geo.card(w.person)) from (
      with connections as (
        select profile.firebase_uid as sender, c.target_uid as recipient
        from geo.early_connections c join geo.early_profiles profile using(source_id)
        where c.kind='friends' and c.target_uid is not null
          and (profile.firebase_uid=identity_row.firebase_uid or c.target_uid=identity_row.firebase_uid)
        group by profile.firebase_uid,c.target_uid
        -- The original UID list had no status. Never let a duplicate override a refusal.
        having bool_and(c.agreed is true or (c.agreed is null and c.representation='uid'))
      )
      select distinct e.person
      from connections a join connections b on b.sender=a.recipient and b.recipient=a.sender
      join geo.early_identities e on e.firebase_uid=a.recipient join geo.profiles p on p.id=e.person
      where a.sender=identity_row.firebase_uid and e.person<>u and e.verified_source
        and p.intro_done and p.suspended_at is null and not geo.blocked(u,e.person)
    )w),'[]'::jsonb) else '[]'::jsonb end);
end $$;

-- Count the matching restricted records so the final results page is unambiguous.
create or replace function geo.original_library(p_query text default '',p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=geo.require_user();
begin
  if not geo.is_admin(u) then raise exception 'Administrator access required.' using errcode='42501'; end if;
  return jsonb_build_object('total',(select count(*) from geo.early_notes where firebase_uid is null),
    'matches',(select count(*) from geo.early_notes where firebase_uid is null
      and (p_query='' or position(lower(btrim(p_query)) in lower(coalesce(title,'')||' '||coalesce(body,'')))>0)),
    'owned',(select count(*) from geo.early_notes where firebase_uid is not null),
    'claimed',(select count(*) from geo.early_notes where live_id is not null),
    'items',coalesce((select jsonb_agg(to_jsonb(t)) from (
      select source_id as id,title,body,lat,lng,noted_at from geo.early_notes where firebase_uid is null
      and (p_query='' or position(lower(btrim(p_query)) in lower(coalesce(title,'')||' '||coalesce(body,'')))>0)
      order by noted_at desc,source_id limit 50 offset greatest(0,p_offset))t),'[]'::jsonb));
end $$;
