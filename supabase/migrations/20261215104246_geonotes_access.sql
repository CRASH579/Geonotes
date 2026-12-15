create function geo.account_overview() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=geo.require_user(); state jsonb;
begin
  select geo.card(u)||jsonb_build_object('admin',geo.is_admin(u),'radius',radius,'units',units,'theme',theme,'ready',intro_done)
    into state from geo.profiles where id=u;
  return jsonb_build_object(
    'person',state,
    'relations',coalesce((select jsonb_agg(geo.card(p.id)||jsonb_build_object('state',case
       when f.state='accepted' then 'friend' when f.sender=u then 'outbound' else 'inbound' end) order by f.changed_at desc)
      from geo.friendships f join geo.profiles p on p.id=case when f.sender=u then f.recipient else f.sender end
      where u in (sender,recipient) and p.suspended_at is null),'[]'::jsonb),
    'blocked',coalesce((select jsonb_agg(geo.card(b.blocked)) from geo.blocks b where b.blocker=u),'[]'::jsonb),
    'groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'access',g.access,'owner',geo.card(g.owner_id),
      'role',m.rank,'count',(select count(*) from geo.members gm where gm.circle_id=g.id and gm.rank<>'invited'))
      order by g.name) from geo.members m join geo.circles g on m.circle_id=g.id where m.member_id=u),'[]'::jsonb),
    'counts',jsonb_build_object(
      'notes',(select count(*) from geo.notes where author=u and deleted_at is null),
      'saved',(select count(*) from geo.bookmarks s join geo.notes n on n.id=s.note_id where s.member_id=u and n.deleted_at is null and geo.readable(n.author,n.audience,n.circle_id,n.deleted_at,n.hidden_at)),
      'trash',(select count(*) from geo.notes where author=u and deleted_at is not null),
      'reports',case when geo.is_admin(u) then (select count(*) from geo.reports where status='open') else 0 end));
end $$;
create function geo.update_profile(p_label text,p_handle text,p_color text,p_radius int,p_units text,p_theme text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=geo.require_user(); h text:=lower(btrim(p_handle));
begin
  perform geo.check_rate(u,'profile',24);
  if length(btrim(p_label)) not between 1 and 54 then raise exception 'Use 1 to 54 characters for your name.'; end if;
  if h!~'^[a-z][a-z0-9_]{2,23}$' then raise exception 'Use 3–24 letters, numbers or underscores. Start with a letter.'; end if;
  update geo.profiles set label=btrim(p_label),handle=h,color=p_color,radius=p_radius,units=p_units,
    theme=p_theme,intro_done=true,updated_at=now() where id=u;
  return geo.card(u);
exception when unique_violation then raise exception 'That username is taken. Try another.';
end $$;
create function geo.search_people(p_query text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=geo.require_user(); q text:=lower(ltrim(btrim(p_query),'@'));
begin
  if length(q) not between 2 and 60 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(geo.card(c.id)) from
    (select id from geo.profiles where id<>u and suspended_at is null and intro_done
     and (starts_with(handle,q) or starts_with(lower(label),q))
     and not geo.blocked(u,id) order by (handle=q) desc,handle limit 20) c),'[]'::jsonb);
end $$;
create function geo.friend_action(p_action text,p_user uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=geo.require_user();
begin
  if u=p_user or p_user is null then raise exception 'Choose another person.'; end if;
  perform geo.check_rate(u,'connections',25);
  perform pg_advisory_xact_lock(hashtextextended(least(u,p_user)::text||greatest(u,p_user)::text,1));
  if p_action='unblock' then
    delete from geo.blocks where blocker=u and blocked=p_user;
  elsif p_action='block' then
    insert into geo.blocks values(u,p_user,now()) on conflict do nothing;
    delete from geo.friendships where (sender=u and recipient=p_user) or (sender=p_user and recipient=u);
    delete from geo.members m using geo.circles c where c.id=m.circle_id and m.rank='invited'
      and ((c.owner_id=u and m.member_id=p_user) or (c.owner_id=p_user and m.member_id=u));
  elsif p_action='remove' then
    delete from geo.friendships where (sender=u and recipient=p_user) or (sender=p_user and recipient=u);
  elsif geo.blocked(u,p_user) or not exists(select 1 from geo.profiles where id=p_user and suspended_at is null and intro_done) then
    raise exception 'This account is unavailable.';
  elsif p_action='request' then
    insert into geo.friendships(sender,recipient) values(u,p_user);
  elsif p_action='accept' then
    update geo.friendships set state='accepted',changed_at=now() where sender=p_user and recipient=u and state='pending';
    if not found then raise exception 'There is no incoming request from that account.'; end if;
  else raise exception 'Unknown friend action.';
  end if;
  return 'true'::jsonb;
exception when unique_violation then raise exception 'You already have a connection or a pending request.';
end $$;
create function geo.search_groups(p_query text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=geo.require_user(); q text:=lower(btrim(p_query));
begin
  if length(q)>60 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'access',g.access,
       'owner',geo.card(g.owner_id),'count',(select count(*) from geo.members m where m.circle_id=g.id and rank<>'invited')))
     from (select c.* from geo.circles c join geo.profiles p on p.id=c.owner_id where p.suspended_at is null
       and (c.access='public' or (c.access='friends' and geo.connected(u,c.owner_id)))
       and not geo.blocked(u,c.owner_id) and not exists(select 1 from geo.members m where m.member_id=u and m.circle_id=c.id)
       and position(q in lower(c.name))>0 order by c.created_at desc limit 25) g),'[]'::jsonb);
end $$;
create function geo.group_roster(p_group uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=geo.require_user(); me text;
begin
  select rank into me from geo.members where circle_id=p_group and member_id=u and rank<>'invited';
  if not found then raise exception 'Join this group to see the members.'; end if;
  return coalesce((select jsonb_agg(geo.card(member_id)||jsonb_build_object('role',rank) order by rank='owner' desc,rank='admin' desc,joined_at)
    from geo.members where circle_id=p_group and (rank<>'invited' or me in ('owner','admin'))),'[]'::jsonb);
end $$;
create function geo.group_action(p_action text,p_group uuid default null,p_user uuid default null,p_name text default null,p_access text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=geo.require_user(); me text; other text; g geo.circles; key uuid;
begin
  perform geo.check_rate(u,'groups',30);
  if p_action in ('create','edit') and (length(btrim(coalesce(p_name,''))) not between 2 and 60 or coalesce(p_access,'') not in ('public','friends','invite'))
    then raise exception 'Enter a 2–60 character name and choose who can join.'; end if;
  if p_action='create' then
    insert into geo.circles(name,access,owner_id) values(btrim(p_name),p_access,u) returning id into key;
    insert into geo.members(circle_id,member_id,rank) values(key,u,'owner');
    return to_jsonb(key);
  end if;
  select * into g from geo.circles where id=p_group for update;
  if not found then raise exception 'Group unavailable.'; end if;
  select rank into me from geo.members where member_id=u and circle_id=g.id;
  select rank into other from geo.members where member_id=p_user and circle_id=g.id;
  if p_action='join' and (me is null or me='invited') then
    if geo.blocked(u,g.owner_id) or not exists(select 1 from geo.profiles where id=g.owner_id and suspended_at is null)
      or not (coalesce(me,'')='invited' or g.access='public' or (g.access='friends' and geo.connected(u,g.owner_id)))
      then raise exception 'You need an invitation to join this group.'; end if;
    insert into geo.members(circle_id,member_id,rank) values(g.id,u,'member')
      on conflict(circle_id,member_id) do update set rank='member',joined_at=now() where geo.members.rank='invited';
  elsif p_action='leave' and me in ('admin','member','invited') then
    delete from geo.members where circle_id=g.id and member_id=u;
  elsif p_action='edit' and me='owner' then
    update geo.circles set name=btrim(p_name),access=p_access where id=g.id;
  elsif p_action='delete' and me='owner' then
    delete from geo.circles where id=g.id;
  elsif p_action='invite' and me in ('admin','owner') and other is null and geo.connected(u,p_user)
    and not geo.blocked(p_user,g.owner_id) and exists(select 1 from geo.profiles where id=p_user and suspended_at is null) then
    insert into geo.members(circle_id,member_id,rank) values(g.id,p_user,'invited');
  elsif p_action='remove' and u<>p_user and ((me='owner' and other<>'owner') or (me='admin' and other in ('member','invited'))) then
    delete from geo.members where circle_id=g.id and member_id=p_user;
  elsif p_action in ('promote','demote') and me='owner' and other in ('member','admin') then
    update geo.members set rank=case when p_action='promote' then 'admin' else 'member' end where circle_id=g.id and member_id=p_user;
  else raise exception 'You cannot make that change to this group.' using errcode='42501';
  end if;
  return to_jsonb(g.id);
end $$;
create function public.account_overview() returns jsonb language sql stable security invoker set search_path='' as $$
  select geo.account_overview();
$$;
revoke execute on function public.account_overview(),geo.account_overview() from public, anon, authenticated;
grant execute on function public.account_overview(),geo.account_overview() to authenticated;

create function public.update_profile(p_label text,p_handle text,p_color text,p_radius int,p_units text,p_theme text) returns jsonb language sql security invoker set search_path='' as $$
  select geo.update_profile(p_label,p_handle,p_color,p_radius,p_units,p_theme);
$$;
revoke execute on function public.update_profile(text,text,text,int,text,text),geo.update_profile(text,text,text,int,text,text) from public, anon, authenticated;
grant execute on function public.update_profile(text,text,text,int,text,text),geo.update_profile(text,text,text,int,text,text) to authenticated;

create function public.search_people(p_query text) returns jsonb language sql stable security invoker set search_path='' as $$
  select geo.search_people(p_query);
$$;
revoke execute on function public.search_people(text),geo.search_people(text) from public, anon, authenticated;
grant execute on function public.search_people(text),geo.search_people(text) to authenticated;

create function public.friend_action(p_action text,p_user uuid) returns jsonb language sql security invoker set search_path='' as $$
  select geo.friend_action(p_action,p_user);
$$;
revoke execute on function public.friend_action(text,uuid),geo.friend_action(text,uuid) from public, anon, authenticated;
grant execute on function public.friend_action(text,uuid),geo.friend_action(text,uuid) to authenticated;

create function public.search_groups(p_query text) returns jsonb language sql stable security invoker set search_path='' as $$
  select geo.search_groups(p_query);
$$;
revoke execute on function public.search_groups(text),geo.search_groups(text) from public, anon, authenticated;
grant execute on function public.search_groups(text),geo.search_groups(text) to authenticated;

create function public.group_roster(p_group uuid) returns jsonb language sql stable security invoker set search_path='' as $$
  select geo.group_roster(p_group);
$$;
revoke execute on function public.group_roster(uuid),geo.group_roster(uuid) from public, anon, authenticated;
grant execute on function public.group_roster(uuid),geo.group_roster(uuid) to authenticated;

create function public.group_action(p_action text,p_group uuid default null,p_user uuid default null,p_name text default null,p_access text default null) returns jsonb language sql security invoker set search_path='' as $$
  select geo.group_action(p_action,p_group,p_user,p_name,p_access);
$$;
revoke execute on function public.group_action(text,uuid,uuid,text,text),geo.group_action(text,uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.group_action(text,uuid,uuid,text,text),geo.group_action(text,uuid,uuid,text,text) to authenticated;
