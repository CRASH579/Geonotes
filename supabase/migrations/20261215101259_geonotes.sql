-- The Data API exposes public, never geo. Every write runs through a purpose-specific
-- function. No client can update a role, choose an author or overwrite an edit blindly.
create extension if not exists postgis with schema extensions;
create schema geo;
revoke all on schema geo from public, anon, authenticated;
grant usage on schema geo to authenticated, anon;
alter default privileges in schema geo revoke all on tables from public, anon, authenticated;
alter default privileges in schema geo revoke execute on functions from public, anon, authenticated;
revoke create on schema public from public, anon, authenticated;
create table geo.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z][a-z0-9_]{2,23}$'),
  label text not null check (length(btrim(label)) between 1 and 54),
  color text not null default 'mint' check (color in ('mint','peach','pink','blue','violet','butter')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  suspended_at timestamptz,
  radius integer not null default 15 check(radius between 1 and 500),
  units text not null default 'km' check (units in ('km','mi')),
  theme text not null default 'night' check(theme in ('night','day')),
  intro_done boolean not null default false
);
create table geo.admin_emails (
  digest bytea primary key check (octet_length(digest)=32)
);
create table geo.friendships (
  sender uuid not null references geo.profiles on delete cascade,
  recipient uuid not null references geo.profiles on delete cascade,
  state text not null default 'pending' check(state in ('pending','accepted')),
  created_at timestamptz not null default now(),
  changed_at timestamptz not null default now(),
  primary key (sender,recipient),
  check(sender <> recipient)
);
create unique index friendships_pair on geo.friendships(least(sender,recipient), greatest(sender,recipient));
create index friendships_recipient on geo.friendships(recipient);
create table geo.blocks (
  blocker uuid not null references geo.profiles on delete cascade,
  blocked uuid not null references geo.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key(blocker,blocked), check(blocker <> blocked)
);
create index blocks_target on geo.blocks(blocked);
create table geo.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(btrim(name)) between 2 and 60),
  owner_id uuid not null references geo.profiles on delete cascade,
  access text not null default 'invite' check(access in ('invite','friends','public')),
  created_at timestamptz not null default now()
);
create index circles_by_owner on geo.circles(owner_id);
create table geo.members (
  circle_id uuid not null references geo.circles on delete cascade,
  member_id uuid not null references geo.profiles on delete cascade,
  rank text not null check(rank in ('owner','admin','member','invited')),
  joined_at timestamptz not null default now(),
  primary key(circle_id,member_id)
);
create unique index circles_one_owner on geo.members(circle_id) where rank='owner';
create index members_by_user on geo.members(member_id,circle_id);
create table geo.notes (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references geo.profiles on delete cascade,
  title text not null check(length(btrim(title)) between 1 and 100),
  body text not null default '' check(length(body)<=6000),
  place text not null default '' check(length(place)<=180),
  lat double precision not null check(lat between -90 and 90),
  lng double precision not null check(lng between -180 and 180),
  point extensions.geography(point,4326) generated always as
    (extensions.st_setsrid(extensions.st_makepoint(lng,lat),4326)::extensions.geography) stored,
  audience text not null default 'private' check(audience in ('private','friends','group','public')),
  circle_id uuid references geo.circles on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision bigint not null default 1,
  deleted_at timestamptz, hidden_at timestamptz,
  check((audience='group')=(circle_id is not null))
);
create index notes_by_point on geo.notes using gist(point);
create index notes_by_author on geo.notes(author,updated_at desc);
create index notes_by_circle on geo.notes(circle_id) where circle_id is not null;
create index notes_by_publication on geo.notes(audience,updated_at desc) where deleted_at is null;
create table geo.bookmarks(
  member_id uuid not null references geo.profiles on delete cascade,
  note_id uuid not null references geo.notes on delete cascade,
  saved_at timestamptz not null default now(),
  primary key(member_id,note_id)
);
create index bookmarks_by_note on geo.bookmarks(note_id);
create table geo.reports(
  id uuid primary key default gen_random_uuid(),
  reporter uuid references geo.profiles on delete set null,
  note_id uuid not null references geo.notes on delete cascade,
  reason text not null check(length(btrim(reason)) between 4 and 500),
  reported_title text not null,
  reported_body text not null,
  submitted_at timestamptz not null default now(),
  status text not null default 'open' check(status in ('open','hidden','dismissed')),
  reviewed_at timestamptz, reviewed_by uuid references geo.profiles on delete set null
);
create unique index one_active_report on geo.reports(reporter,note_id) where status='open';
create index reports_by_note on geo.reports(note_id);
create index reports_reviewed_by on geo.reports(reviewed_by);
create index reports_by_reporter on geo.reports(reporter);
create table geo.moderation(
  id bigint generated always as identity primary key,
  actor uuid references geo.profiles on delete set null,
  action text not null,
  subject uuid not null,
  reason text not null check(length(btrim(reason)) between 3 and 500),
  created_at timestamptz not null default now()
);
create index moderation_actor on geo.moderation(actor);
create index moderation_subject on geo.moderation(subject,created_at desc);
create table geo.activity(
  member_id uuid not null references geo.profiles on delete cascade,
  kind text not null, bucket timestamptz not null, total integer not null,
  primary key(member_id,kind)
);
-- RLS is fail-closed. Only map reads get a policy, no direct API grants on the other tables.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname='geo' loop
    execute format('alter table geo.%I enable row level security',t.tablename);
  end loop;
end $$;
revoke all on all tables in schema geo from anon,authenticated,public;
create function geo.make_profile() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  -- Ignore client-supplied metadata entirely. Generate a handle unrelated to email.
  insert into geo.profiles(id,handle,label)
  values(new.id,'pin_'||substr(replace(new.id::text,'-',''),1,14),'Map reader')
  on conflict(id) do nothing;
  return new;
end $$;
create trigger create_profile after insert on auth.users for each row execute function geo.make_profile();
create function geo.is_admin(person uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select person is not null and person=auth.uid() and exists(
    select 1 from auth.users u join geo.profiles p on p.id=u.id
    join geo.admin_emails a on a.digest=sha256(convert_to(lower(btrim(u.email)),'UTF8'))
    where u.id=person and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
      and p.suspended_at is null
  )
$$;
create function geo.require_user() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
  if u is null then raise exception 'Sign in to continue.' using errcode='42501'; end if;
  if not exists(select 1 from geo.profiles p join auth.users a on a.id=p.id
     where p.id=u and p.suspended_at is null and a.email_confirmed_at is not null and not coalesce(a.is_anonymous,false))
    then raise exception 'Check your email verification or contact GeoNotes about your account.' using errcode='42501'; end if;
  return u;
end $$;
create function geo.check_rate(person uuid,op text,lim integer) returns void
language plpgsql set search_path='' as $$
declare n int;
begin
  insert into geo.activity as a values(person,op,date_trunc('minute',now()),1)
  on conflict(member_id,kind) do update set
    total=case when a.bucket=excluded.bucket then a.total+1 else 1 end,bucket=excluded.bucket
  returning total into n;
  if n>lim then raise exception 'Please wait a minute and try again.'; end if;
end $$;
create function geo.connected(a uuid,b uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from geo.friendships where least(sender,recipient)=least(a,b)
    and greatest(sender,recipient)=greatest(a,b) and state='accepted')
$$;
create function geo.blocked(a uuid,b uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from geo.blocks where (blocker=a and blocked=b) or (blocker=b and blocked=a))
$$;
create function geo.member_of(g uuid,u uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from geo.members where circle_id=g and member_id=u and rank<>'invited')
$$;
create function geo.readable(who uuid,kind text,g uuid,deleted timestamptz,hidden timestamptz) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
  if not exists(select 1 from geo.profiles where id=who and suspended_at is null) then return false; end if;
  if u=who then return true; end if;
  if deleted is not null or hidden is not null then return false; end if;
  if u is null then return kind='public'; end if;
  if geo.blocked(u,who) or not exists(select 1 from geo.profiles where id=u and suspended_at is null) then return false; end if;
  return case kind when 'public' then true when 'friends' then geo.connected(u,who)
    when 'group' then geo.member_of(g,u) else false end;
end $$;
create policy allowed_notes on geo.notes for select to anon,authenticated
  using (geo.readable(author,audience,circle_id,deleted_at,hidden_at));
create function geo.card(person uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',p.id,'handle',p.handle,'label',p.label,'color',p.color)
  from geo.profiles p where p.id=person
$$;
create function geo.keep_notes() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='circles' then
    update geo.notes set audience='private',circle_id=null,updated_at=now(),revision=revision+1 where circle_id=old.id;
  else
    update geo.notes set audience='private',circle_id=null,updated_at=now(),revision=revision+1
    where circle_id=old.circle_id and author=old.member_id;
  end if;
  return old;
end $$;
create trigger keep_group_notes before delete on geo.circles for each row execute function geo.keep_notes();
create trigger keep_member_notes before delete on geo.members for each row execute function geo.keep_notes();
revoke all on all functions in schema geo from public,anon,authenticated;
