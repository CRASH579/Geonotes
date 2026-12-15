-- A restore is an ownership action. Sharing it again requires a separate, explicit edit.
-- Only one independently verified Firebase identity may be associated with an email.
create unique index early_verified_owner on geo.early_identities(email_digest) where verified_source;

create or replace function geo.note_action(p_action text,p_id uuid,p_reason text default null,p_revision bigint default null)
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
    update geo.notes set
      deleted_at=case when p_action='trash' then now() end,
      audience=case when p_action='restore' then 'private' else audience end,
      circle_id=case when p_action='restore' then null else circle_id end,
      updated_at=now(),revision=revision+1 where id=n.id;
  else raise exception 'This note has changed or the action is unavailable.'; end if;
  return 'true'::jsonb;
end $$;
