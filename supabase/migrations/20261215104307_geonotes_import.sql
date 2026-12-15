-- Keep source identifiers and original attribute values separate from live identities.
-- A Firestore document does not confer ownership of a verified account or an admin role.
create table geo.early_identities(
  firebase_uid text primary key,
  email_digest bytea not null check(octet_length(email_digest)=32),
  verified_source boolean not null default false,
  person uuid unique references geo.profiles on delete set null,
  linked_at timestamptz
);
create index early_by_email on geo.early_identities(email_digest);
create table geo.early_profiles(
  source_id text primary key, firebase_uid text not null references geo.early_identities,
  original_handle text not null, joined_at timestamptz not null, created_at timestamptz not null, updated_at timestamptz not null,
  fingerprint text not null
);
create index early_profiles_by_uid on geo.early_profiles(firebase_uid);
create table geo.early_connections(
  source_id text not null references geo.early_profiles, ordinal int not null, kind text not null,
  target_uid text, handle text, agreed boolean, request_id text, representation text not null,
  primary key(source_id,kind,ordinal)
);
create index early_target on geo.early_connections(target_uid);
create table geo.early_notes(
  source text not null check(source in ('notes','test-notes')), source_id text not null,
  firebase_uid text references geo.early_identities, owner_field text, original_handle text,
  title text, body text, body_field text, photo text,
  lat double precision not null check(lat between -90 and 90),lng double precision not null check(lng between -180 and 180),
  coordinate_type text not null,original_access text, original_access_field text, timestamp_field text not null,
  noted_at timestamptz not null,created_at timestamptz not null,updated_at timestamptz not null,
  fingerprint text not null, live_id uuid unique references geo.notes on delete set null,
  primary key(source,source_id)
);
create index early_notes_by_uid on geo.early_notes(firebase_uid);
alter table geo.early_identities enable row level security;
alter table geo.early_profiles enable row level security;
alter table geo.early_connections enable row level security;
alter table geo.early_notes enable row level security;
revoke all on geo.early_identities,geo.early_profiles,geo.early_connections,geo.early_notes from anon,authenticated,public;
create function geo.import_status() returns jsonb language plpgsql stable security definer set search_path='' as $$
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
      select distinct e.person from geo.early_connections c join geo.early_profiles s using(source_id)
      join geo.early_identities e on e.firebase_uid=c.target_uid join geo.profiles p on p.id=e.person
      where s.firebase_uid=identity_row.firebase_uid and c.agreed and c.kind='friends' and e.person<>u
        and e.verified_source and p.intro_done and p.suspended_at is null and not geo.blocked(u,e.person)
        and exists(select 1 from geo.early_connections d join geo.early_profiles f using(source_id)
           where f.firebase_uid=c.target_uid and d.agreed and d.target_uid=s.firebase_uid and d.kind='friends')
    )w),'[]'::jsonb) else '[]'::jsonb end);
end $$;
create function geo.restore_library() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=geo.require_user(); old_id text; r geo.early_notes; new_id uuid; imported int:=0;
begin
  select e.firebase_uid into old_id from geo.early_identities e join auth.users a on a.id=u
    where e.verified_source and (e.person=u or (e.person is null and e.linked_at is null)) and a.email_confirmed_at is not null
    and e.email_digest=sha256(convert_to(lower(btrim(a.email)),'UTF8')) for update of e;
  if not found then raise exception 'No verified earlier account was found.'; end if;
  update geo.early_identities set person=u,linked_at=coalesce(linked_at,now()) where firebase_uid=old_id;
  for r in select * from geo.early_notes where firebase_uid=old_id and live_id is null for update loop
    -- Even broadly shared old notes start private. The owner can opt in to sharing again.
    insert into geo.notes(author,title,body,lat,lng,audience,created_at,updated_at)
      values(u,coalesce(nullif(btrim(r.title),''),'Saved place'),coalesce(r.body,''),r.lat,r.lng,'private',r.noted_at,r.noted_at) returning id into new_id;
    update geo.early_notes set live_id=new_id where source=r.source and source_id=r.source_id;
    imported:=imported+1;
  end loop;
  return to_jsonb(imported);
end $$;
create function geo.original_library(p_query text default '',p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=geo.require_user();
begin
  if not geo.is_admin(u) then raise exception 'Administrator access required.' using errcode='42501'; end if;
  return jsonb_build_object('total',(select count(*) from geo.early_notes where firebase_uid is null),
    'owned',(select count(*) from geo.early_notes where firebase_uid is not null),
    'claimed',(select count(*) from geo.early_notes where live_id is not null),
    'items',coalesce((select jsonb_agg(to_jsonb(t)) from (
      select source_id as id,title,body,lat,lng,noted_at from geo.early_notes where firebase_uid is null
      and (p_query='' or position(lower(btrim(p_query)) in lower(coalesce(title,'')||' '||coalesce(body,'')))>0)
      order by noted_at desc,source_id limit 50 offset greatest(0,p_offset))t),'[]'::jsonb));
end $$;
create function public.import_status() returns jsonb language sql stable security invoker set search_path='' as $$
  select geo.import_status();
$$;
revoke execute on function public.import_status(),geo.import_status() from public, anon, authenticated;
grant execute on function public.import_status(),geo.import_status() to authenticated;

create function public.restore_library() returns jsonb language sql security invoker set search_path='' as $$
  select geo.restore_library();
$$;
revoke execute on function public.restore_library(),geo.restore_library() from public, anon, authenticated;
grant execute on function public.restore_library(),geo.restore_library() to authenticated;

create function public.original_library(p_query text default '',p_offset int default 0) returns jsonb language sql stable security invoker set search_path='' as $$
  select geo.original_library(p_query,p_offset);
$$;
revoke execute on function public.original_library(text,int),geo.original_library(text,int) from public, anon, authenticated;
grant execute on function public.original_library(text,int),geo.original_library(text,int) to authenticated;
