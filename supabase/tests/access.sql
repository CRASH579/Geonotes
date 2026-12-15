-- Surround this file with BEGIN and ROLLBACK. Tests use four ephemeral IDs and real API roles.
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid();
  pin uuid; pub uuid; pals uuid; g uuid; together uuid; denied boolean; x jsonb;
  tag text:='access_'||substr(replace(a::text,'-',''),1,8);
begin
  insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data,aud,role)
    select i,i::text||'@test.invalid',now(),'{"admin":true,"role":"admin"}','authenticated','authenticated'
    from unnest(array[a,b,c,d]) i;
  insert into geo.admin_emails(digest) values(sha256(convert_to(d::text||'@test.invalid','UTF8')));
  insert into geo.early_identities(firebase_uid,email_digest,verified_source) values(tag,sha256(convert_to(b::text||'@test.invalid','UTF8')),true);
  insert into geo.early_notes(source,source_id,firebase_uid,title,body,lat,lng,coordinate_type,timestamp_field,noted_at,created_at,updated_at,fingerprint)
    values('test-notes',tag,tag,'Old note','Unshared pin',28.5,77,'point','timestamp',now(),now(),now(),'test');
  insert into geo.early_notes(source,source_id,title,body,lat,lng,coordinate_type,timestamp_field,noted_at,created_at,updated_at,fingerprint)
    select 'notes',tag||'_item_'||v,tag||' archived','Original',28.5,77,'point','timestamp',now(),now(),now(),'test' from generate_series(1,52) v;
  -- The two earliest document formats coexist. An invitation alone must never grant access.
  insert into geo.early_identities(firebase_uid,email_digest,verified_source,person,linked_at)
    values(tag||'_a',sha256(convert_to(a::text||'@test.invalid','UTF8')),true,a,now()),
          (tag||'_c',sha256(convert_to(c::text||'@test.invalid','UTF8')),true,c,now());
  insert into geo.early_profiles(source_id,firebase_uid,original_handle,joined_at,created_at,updated_at,fingerprint)
    select who,who,'Test',now(),now(),now(),'check' from unnest(array[tag,tag||'_a',tag||'_c']) who;
  insert into geo.early_connections(source_id,ordinal,kind,target_uid,representation,agreed) values
    (tag,0,'friends',tag||'_a','uid',null),(tag||'_a',0,'friends',tag,'entry',true),
    (tag,1,'friends',tag||'_c','uid',null),(tag||'_c',0,'friends',tag,'entry',false);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',c)::text,true);
  set local role authenticated;
  perform public.update_profile('Charu',tag||'c','peach',15,'km','night');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a)::text,true);
  perform public.update_profile('Aditi',tag||'a','mint',15,'km','night');
  assert public.account_overview()#>>'{person,admin}'='false','metadata escalation';
  begin perform public.admin_desk(); denied:=false; exception when insufficient_privilege then denied:=true; end;
  assert denied,'moderator dashboard leaked';
  begin perform 1 from geo.early_notes; denied:=false; exception when insufficient_privilege then denied:=true; end;
  assert denied,'archive leaked';
  begin perform public.original_library(tag);denied:=false;exception when insufficient_privilege then denied:=true;end;
  assert denied,'ordinary account could read ownerless pins';
  pin:=(public.write_note(tag||' diary','only mine','India Gate',28.6129,77.2295)->>'id')::uuid;
  pub:=(public.write_note(tag||' cafe','public','India Gate',28.6129,77.2295,'public')->>'id')::uuid;
  pals:=(public.write_note(tag||' chai','friends','Janpath',28.625,77.22,'friends')->>'id')::uuid;
  g:=(public.group_action('create',p_name=>tag||' walking',p_access=>'invite')#>>'{}')::uuid;
  together:=(public.write_note(tag||' tour','group','New Delhi',28.62,77.23,'group',g)->>'id')::uuid;
  assert jsonb_array_length(public.map_notes(28.61,77.23,'mine',15,tag))=4,'missing own notes';
  begin perform public.write_note('forged','wrong version','',28,77,'private',null,pin,8); denied:=false; exception when raise_exception then denied:=true; end;
  assert denied,'stale write';
  perform public.write_note(tag||' entry','edited','India Gate',28.6129,77.2295,'private',null,pin,1);
  perform public.note_action('trash',pin,null,2);
  assert public.map_notes(28.61,77.23,'trash',15,tag)->0->>'body'='edited','trash missing';
  assert public.map_notes(28.61,77.23,'one',p_id=>pin)#>>'{0,trashed}'='true','owner cannot open Trash item';
  assert jsonb_array_length(public.map_notes(28.61,77.23,'mine',15,tag))=3,'trashed pin still listed';
  perform set_config('request.jwt.claims',jsonb_build_object('sub',b)::text,true);
  assert jsonb_array_length(public.map_notes(28.61,77.23,'one',p_id=>pin))=0,'trash deep link exposed';
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a)::text,true);
  perform public.note_action('restore',pin,null,3);
  perform set_config('request.jwt.claims','{}',true);
  set local role anon;
  x:=public.map_notes(28.61,77.23,'nearby',15,tag);
  assert jsonb_array_length(x)=1 and x->0->>'id'=pub::text,'anonymous policy';
  assert jsonb_array_length(public.map_notes(12,77,'nearby',15,tag))=0,'distance filter';
  begin perform public.account_overview();denied:=false;exception when insufficient_privilege then denied:=true;end;
  assert denied,'anonymous account access';
  assert (select count(*) from geo.notes where id in(pin,together,pals,pub))=1,'row security';
  set local role authenticated;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',b)::text,true);
  perform public.update_profile('Bhavna',tag||'b','violet',10,'mi','day');
  assert public.import_status()->>'count'='1','unrecognized verified owner';
  assert public.restore_library()='1'::jsonb,'verified import';
  assert public.restore_library()='0'::jsonb,'legacy replay';
  x:=public.import_status()->'contacts';
  assert jsonb_array_length(x)=1 and x->0->>'id'=a::text,'restore mutual ID and typed connections only';
  assert public.account_overview()->'relations'='[]'::jsonb,'legacy contacts became friends automatically';
  perform public.friend_action('block',a);
  assert public.import_status()->'contacts'='[]'::jsonb,'blocked historical friend';
  perform public.friend_action('unblock',a);
  assert jsonb_array_length(public.map_notes(28.61,77.23,'one',p_id=>pin))=0,'private deep link';
  assert jsonb_array_length(public.search_people(tag||'a'))=1,'search';
  begin perform public.group_action('join',g); denied:=false; exception when raise_exception then denied:=true;end;
  assert denied,'uninvited membership';
  perform public.friend_action('request',a);
  assert jsonb_array_length(public.map_notes(28.61,77.23,'friends',15,tag))=0,'pending exposure';
  begin perform public.friend_action('accept',a);denied:=false;exception when raise_exception then denied:=true;end;
  assert denied,'sender accepted own request';
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a)::text,true);
  perform public.friend_action('accept',b);
  perform public.group_action('invite',g,b);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',b)::text,true);
  assert jsonb_array_length(public.map_notes(28.61,77.23,'groups',15,tag,g))=0,'unaccepted invitation';
  perform public.group_action('join',g);
  assert jsonb_array_length(public.group_roster(g))=2,'roster';
  assert jsonb_array_length(public.map_notes(28.61,77.23,'nearby',15,tag))=3,'friend and group visibility';
  perform public.note_action('save',pals);
  assert jsonb_array_length(public.map_notes(28.61,77.23,'saved',15,tag))=1,'save';
  perform public.friend_action('remove',a);
  assert jsonb_array_length(public.map_notes(28.61,77.23,'saved',15,tag))=0,'saved friend leak';
  perform public.write_note(tag||' my group pin','trip','Delhi',28.61,77.23,'group',g);
  perform public.group_action('leave',g);
  assert jsonb_array_length(public.map_notes(28.61,77.23,'groups',15,tag,g))=0 and public.map_notes(28.61,77.23,'mine',15,tag)->0->>'audience'='private','leave';
  perform set_config('request.jwt.claims',jsonb_build_object('sub',c)::text,true);
  perform public.note_action('report',pub,'Spam in this location');
  perform public.friend_action('block',a);
  assert jsonb_array_length(public.map_notes(28.61,77.23,'nearby',15,tag))=0,'blocking';
  perform public.friend_action('unblock',a);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',d)::text,true);
  assert public.account_overview()#>>'{person,admin}'='true','verified admin';
  x:=public.original_library(tag,50);
  assert x->>'matches'='52' and jsonb_array_length(x->'items')=2 and (x->'items'->0->>'body')='Original','archive search or pagination';
  assert not ((x->'items'->0) ?| array['firebase_uid','photo','original_handle','email']),'archive metadata leaked';
  assert public.admin_desk(tag)#>>'{reports,0,id}' is not null and jsonb_array_length(public.map_notes(28.61,77.23,'one',p_id=>pin))=0,'admin scope';
  perform public.moderate('hide',pub,'Confirmed spam');
  assert jsonb_array_length(public.map_notes(28.61,77.23,'one',p_id=>pub))=0,'failed hide';
  perform public.moderate('restore',pub,'Appeal approved');
  perform public.moderate('suspend',a,'Repeated violation');
  assert jsonb_array_length(public.map_notes(28.61,77.23,'one',p_id=>pub))=0,'suspended pin';
  perform public.moderate('reinstate',a,'Review complete');
  assert jsonb_array_length(public.map_notes(28.61,77.23,'one',p_id=>pub))=1,'restored pin missing';
  -- Restoring may happen months later. A user's audience can have changed in the meantime.
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a)::text,true);
  assert public.map_notes(28.61,77.23,'one',p_id=>pin)#>>'{0,audience}'='private','private restore';
  foreach pin in array array[pub,pals,together] loop
    x:=public.map_notes(28.61,77.23,'one',p_id=>pin)->0;
    perform public.note_action('trash',pin,null,(x->>'revision')::int);
    perform public.note_action('restore',pin,null,(x->>'revision')::int+1);
    x:=public.map_notes(28.61,77.23,'one',p_id=>pin)->0;
    assert x->>'audience'='private' and x->>'circle_id' is null and (x->>'trashed')::boolean=false, 'restoring silently reshared a note';
    perform set_config('request.jwt.claims',jsonb_build_object('sub',c)::text,true);
    assert jsonb_array_length(public.map_notes(28.61,77.23,'one',p_id=>pin))=0,'third party can still see restored note';
    perform set_config('request.jwt.claims',jsonb_build_object('sub',a)::text,true);
  end loop;
  reset role;
  perform set_config('geonotes.check','passed',true);
end $$;
select current_setting('geonotes.check') as permissions_test;
