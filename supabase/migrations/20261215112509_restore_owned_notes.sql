-- An owner can open a pin in Trash without restoring it first. Other users lose access immediately.
create or replace function public.map_notes(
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
        where case when p_scope='trash' then n.deleted_at is not null and n.author=u
                   when p_scope='one' then n.deleted_at is null or n.author=u
                   else n.deleted_at is null end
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
