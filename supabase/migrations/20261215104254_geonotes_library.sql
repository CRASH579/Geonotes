-- Map queries execute as the caller, so the notes policy also protects direct deep links.
grant select on geo.notes,geo.bookmarks to authenticated,anon;
grant execute on function geo.readable(uuid,text,uuid,timestamptz,timestamptz) to authenticated,anon;
create policy own_bookmarks on geo.bookmarks for select to authenticated using (member_id=(select auth.uid()));
create function geo.note_context(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('author',geo.card(n.author),'group_name',c.name)
  from geo.notes n left join geo.circles c on n.circle_id=c.id where n.id=p_id and
    geo.readable(n.author,n.audience,n.circle_id,n.deleted_at,n.hidden_at)
$$;
revoke all on function geo.note_context(uuid) from public;
grant execute on function geo.note_context(uuid) to authenticated,anon;
create function public.map_notes(
  p_lat double precision,p_lng double precision,p_scope text default 'nearby',p_radius int default 15,
  p_query text default '',p_group uuid default null,p_id uuid default null,p_offset int default 0,p_limit int default 100)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare u uuid:=auth.uid(); center_point extensions.geography;
begin
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180
    or p_radius not between 1 and 500 or p_offset<0 or p_offset is null or p_limit is null or p_limit not between 1 and 150
    or p_scope not in ('nearby','mine','friends','groups','public','saved','trash','one')
    or length(p_query)>120 then raise exception 'Check the search area and try again.'; end if;
  if u is null and p_scope not in ('nearby','public','one') then raise exception 'Sign in to see those notes.' using errcode='42501'; end if;
  center_point=extensions.st_setsrid(extensions.st_makepoint(p_lng,p_lat),4326)::extensions.geography;
  return coalesce((select jsonb_agg((to_jsonb(x)-'author_id')||geo.note_context(x.id) order by x.sort_index)
    from (
      select found.*,row_number() over(order by case when p_scope in ('nearby','public') then found.distance end,
        found.updated_at desc, found.id) sort_index from (
        select n.id,n.author author_id,n.title,n.body,n.place,n.lat,n.lng,n.audience,n.circle_id,n.created_at,n.updated_at,n.revision,
          n.deleted_at is not null as trashed,n.hidden_at is not null as hidden,b.note_id is not null as saved,
          round(extensions.st_distance(n.point,center_point))::integer distance
        from geo.notes n left join geo.bookmarks b on n.id=b.note_id and b.member_id=u
        where case when p_scope='trash' then n.deleted_at is not null and n.author=u else n.deleted_at is null end
          and case p_scope
            when 'nearby' then extensions.st_dwithin(n.point,center_point,p_radius*1000.0)
            when 'public' then n.audience='public' and extensions.st_dwithin(n.point,center_point,p_radius*1000.0)
            when 'mine' then n.author=u
            when 'friends' then n.audience='friends' and n.author<>u
            when 'groups' then n.audience='group' and (p_group is null or n.circle_id=p_group)
            when 'saved' then b.note_id is not null
            when 'trash' then n.author=u
            when 'one' then n.id=p_id
            else false end
          and (p_query='' or position(lower(btrim(p_query)) in lower(n.title||' '||n.body||' '||n.place))>0)
        order by case when p_scope in ('nearby','public') then extensions.st_distance(n.point,center_point) end, n.updated_at desc,n.id
        limit p_limit offset p_offset
      ) found
    ) x),'[]'::jsonb);
end $$;
revoke all on function public.map_notes(double precision,double precision,text,int,text,uuid,uuid,int,int) from public;
grant execute on function public.map_notes(double precision,double precision,text,int,text,uuid,uuid,int,int) to authenticated,anon;
create function geo.write_note(p_title text,p_body text,p_place text,p_lat double precision,p_lng double precision,
  p_audience text default 'private',p_group uuid default null,p_id uuid default null,p_revision bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=geo.require_user(); n geo.notes;
begin
  perform geo.check_rate(u,'write',22);
  if length(btrim(coalesce(p_title,''))) not between 1 and 100 or length(p_body)>6000 or length(p_place)>180 then
    raise exception 'Add a title up to 100 characters, a note up to 6,000 and a place up to 180.'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Pick a point on the map.'; end if;
  if p_audience='group' then
    perform 1 from geo.members where circle_id=p_group and member_id=u and rank<>'invited' for share;
    if not found then raise exception 'Choose a group you belong to.'; end if;
  elsif p_group is not null or coalesce(p_audience,'') not in ('private','public','friends') then
    raise exception 'Select who can see the note.'; end if;
  if p_id is null then
    insert into geo.notes(author,title,body,place,lat,lng,audience,circle_id)
      values(u,btrim(p_title),btrim(coalesce(p_body,'')),btrim(coalesce(p_place,'')),p_lat,p_lng,p_audience,p_group) returning * into n;
  else
    update geo.notes set title=btrim(p_title),body=btrim(coalesce(p_body,'')),place=btrim(coalesce(p_place,'')),lat=p_lat,lng=p_lng,
      audience=p_audience,circle_id=p_group,revision=revision+1,updated_at=now()
    where author=u and id=p_id and deleted_at is null and revision=p_revision returning * into n;
    if not found then raise exception 'This note has changed or is unavailable. Reopen it before editing.'; end if;
  end if;
  return jsonb_build_object('id',n.id,'revision',n.revision);
end $$;
create function geo.note_action(p_action text,p_id uuid,p_reason text default null,p_revision bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=geo.require_user(); n geo.notes;
begin
  perform geo.check_rate(u,'notes',48);
  if p_action='unsave' then
    delete from geo.bookmarks where member_id=u and note_id=p_id;
    return 'true'::jsonb;
  end if;
  select * into n from geo.notes where id=p_id and geo.readable(author,audience,circle_id,deleted_at,hidden_at) for update;
  if not found then raise exception 'This note is unavailable.'; end if;
  if p_action='save' and n.deleted_at is null then
    insert into geo.bookmarks(member_id,note_id) values(u,n.id) on conflict do nothing;
  elsif p_action='report' and n.author<>u and n.deleted_at is null then
    perform geo.check_rate(u,'reports',6);
    if length(btrim(coalesce(p_reason,''))) not between 4 and 500 then raise exception 'Tell us what happened in 4–500 characters.'; end if;
    insert into geo.reports(reporter,note_id,reason,reported_title,reported_body)
      values(u,n.id,btrim(p_reason),n.title,n.body) on conflict do nothing;
  elsif n.author=u and n.revision=p_revision and ((p_action='trash' and n.deleted_at is null) or (p_action='restore' and n.deleted_at is not null)) then
    update geo.notes set deleted_at=case when p_action='trash' then now() end,updated_at=now(),revision=revision+1 where id=n.id;
  else raise exception 'This note has changed or the action is unavailable.'; end if;
  return 'true'::jsonb;
end $$;
create function geo.admin_desk(p_query text default '',p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=geo.require_user(); q text:=lower(btrim(p_query)); skip int:=greatest(0,coalesce(p_offset,0));
begin
  if not geo.is_admin(u) then raise exception 'Administrator access required.' using errcode='42501'; end if;
  return jsonb_build_object(
    'counts',jsonb_build_object('members',(select count(*) from geo.profiles),'groups',(select count(*) from geo.circles),
      'public',(select count(*) from geo.notes where deleted_at is null and hidden_at is null and audience='public'),
      'suspended',(select count(*) from geo.profiles where suspended_at is not null)),
    'reports',coalesce((select jsonb_agg(to_jsonb(r)) from (
      select r.id,r.reason,r.reported_title title,r.reported_body body,r.submitted_at,r.status,r.note_id,
         geo.card(n.author) author,geo.card(r.reporter) reporter,n.hidden_at is not null hidden
      from geo.reports r join geo.notes n on n.id=r.note_id order by (r.status='open') desc,r.submitted_at desc limit 50 offset skip) r),'[]'::jsonb),
    'people',coalesce((select jsonb_agg(geo.card(p.id)||jsonb_build_object('suspended',p.suspended_at is not null,'joined',p.created_at))
      from (select * from geo.profiles where q='' or position(q in lower(label||' @'||handle))>0 order by suspended_at nulls last,created_at desc limit 50 offset skip)p),'[]'::jsonb),
    'notes',coalesce((select jsonb_agg(to_jsonb(k)) from
      (select n.id,n.title,n.body,n.updated_at,geo.card(n.author) author,n.hidden_at is not null hidden
       from geo.notes n where audience='public' and deleted_at is null and (q='' or position(q in lower(title||' '||body))>0)
       order by (hidden_at is not null) desc,updated_at desc limit 50 offset skip) k),'[]'::jsonb),
    'log',coalesce((select jsonb_agg(to_jsonb(j)) from
      (select a.id,a.action,a.reason,a.created_at,geo.card(a.actor) actor,a.subject
       from geo.moderation a order by a.id desc limit 50 offset skip)j),'[]'::jsonb));
end $$;
create function geo.moderate(p_action text,p_id uuid,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=geo.require_user();
begin
  if not geo.is_admin(u) then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if length(btrim(coalesce(p_reason,''))) not between 3 and 500 then raise exception 'Add a short reason for the review log.'; end if;
  if p_action in ('suspend','reinstate') then
    update geo.profiles set suspended_at=case when p_action='suspend' then now() end where id=p_id and id<>u
      and not exists (select 1 from auth.users a join geo.admin_emails e on e.digest=sha256(convert_to(lower(btrim(a.email)),'UTF8')) where a.id=p_id and a.email_confirmed_at is not null);
    if not found then raise exception 'That account cannot be changed.'; end if;
  elsif p_action in ('hide','restore') then
    update geo.notes set hidden_at=case when p_action='hide' then now() end,revision=revision+1
      where id=p_id and (audience='public' or exists(select 1 from geo.reports where note_id=p_id));
    if not found then raise exception 'Only public or reported content can be moderated.'; end if;
    update geo.reports set status=case when p_action='hide' then 'hidden' else 'dismissed' end,reviewed_by=u,reviewed_at=now()
      where note_id=p_id and status in ('open','hidden');
  elsif p_action='dismiss' then
    update geo.reports set status='dismissed',reviewed_by=u,reviewed_at=now() where id=p_id and status='open';
    if not found then raise exception 'This report is no longer open.'; end if;
  else raise exception 'Unknown moderation action.'; end if;
  insert into geo.moderation(actor,action,subject,reason) values(u,p_action,p_id,btrim(p_reason));
  return 'true'::jsonb;
end $$;
create function public.write_note(p_title text,p_body text,p_place text,p_lat float8,p_lng float8,p_audience text default 'private',p_group uuid default null,p_id uuid default null,p_revision bigint default null) returns jsonb language sql security invoker set search_path='' as $$
  select geo.write_note(p_title,p_body,p_place,p_lat,p_lng,p_audience,p_group,p_id,p_revision);
$$;
revoke execute on function public.write_note(text,text,text,float8,float8,text,uuid,uuid,bigint),geo.write_note(text,text,text,float8,float8,text,uuid,uuid,bigint) from public, anon, authenticated;
grant execute on function public.write_note(text,text,text,float8,float8,text,uuid,uuid,bigint),geo.write_note(text,text,text,float8,float8,text,uuid,uuid,bigint) to authenticated;

create function public.note_action(p_action text,p_id uuid,p_reason text default null,p_revision bigint default null) returns jsonb language sql security invoker set search_path='' as $$
  select geo.note_action(p_action,p_id,p_reason,p_revision);
$$;
revoke execute on function public.note_action(text,uuid,text,bigint),geo.note_action(text,uuid,text,bigint) from public, anon, authenticated;
grant execute on function public.note_action(text,uuid,text,bigint),geo.note_action(text,uuid,text,bigint) to authenticated;

create function public.admin_desk(p_query text default '',p_offset int default 0) returns jsonb language sql stable security invoker set search_path='' as $$
  select geo.admin_desk(p_query,p_offset);
$$;
revoke execute on function public.admin_desk(text,int),geo.admin_desk(text,int) from public, anon, authenticated;
grant execute on function public.admin_desk(text,int),geo.admin_desk(text,int) to authenticated;

create function public.moderate(p_action text,p_id uuid,p_reason text) returns jsonb language sql security invoker set search_path='' as $$
  select geo.moderate(p_action,p_id,p_reason);
$$;
revoke execute on function public.moderate(text,uuid,text),geo.moderate(text,uuid,text) from public, anon, authenticated;
grant execute on function public.moderate(text,uuid,text),geo.moderate(text,uuid,text) to authenticated;
