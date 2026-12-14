begin;
create table public.materials (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.users(id) on delete cascade,
 idempotency_key uuid not null,tool text not null check(tool in ('learn','exam','notes','homework','test')),
 kind text not null check(kind in ('topic','text','url','pdf','image','document')),
 title text not null default '' check(length(title)<=160),input text not null default '' check(length(input)<=12000),
 options jsonb not null default '{}' check(jsonb_typeof(options)='object' and octet_length(options::text)<2000),
 file_path text,declared_size bigint not null default 0 check(declared_size between 0 and 104857600),file_hash text,
 status text not null check(status in ('awaiting_upload','queued','scanning','extracting','structuring','ready','failed','cancelled','deleted')),
 error text,structure jsonb,confirmed boolean not null default false,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),deleted_at timestamptz,
 unique(user_id,idempotency_key)
);
create index materials_owner_recent on public.materials(user_id,created_at desc) where deleted_at is null;
create index materials_owner_hash on public.materials(user_id,file_hash) where deleted_at is null and file_hash is not null;
create table public.material_chunks (
 id uuid primary key default gen_random_uuid(),material_id uuid not null references public.materials(id) on delete cascade,
 index integer not null,text text not null,page_start integer not null,page_end integer not null,unique(material_id,index)
);
create index material_chunks_source on public.material_chunks(material_id,page_start);
create table public.material_jobs (
 material_id uuid primary key references public.materials(id) on delete cascade,attempts integer not null default 0,
 available_at timestamptz not null default now(),lease_token uuid,lease_until timestamptz
);
create index material_jobs_pending on public.material_jobs(available_at,lease_until);
-- Outbox survives account deletion; delayed cleanup also catches late signed uploads.
create table public.storage_cleanup (
 id bigint generated always as identity primary key,object_path text not null,available_at timestamptz not null default now(),final_after timestamptz not null default now()+interval '3 hours'
);
create index storage_cleanup_pending on public.storage_cleanup(available_at);
alter table public.materials enable row level security;
alter table public.material_chunks enable row level security;
alter table public.material_jobs enable row level security;
alter table public.storage_cleanup enable row level security;
revoke all on public.materials,public.material_chunks,public.material_jobs,public.storage_cleanup from anon,authenticated;
grant select on public.materials,public.material_chunks to authenticated;
grant all on public.materials,public.material_chunks,public.material_jobs,public.storage_cleanup to service_role;
grant usage,select on sequence public.storage_cleanup_id_seq to service_role;
create policy materials_owner on public.materials for select to authenticated using(user_id=auth.uid() and public.can_study() and deleted_at is null);
create policy chunks_owner on public.material_chunks for select to authenticated using(exists(select 1 from public.materials m where m.id=material_id and m.user_id=auth.uid() and m.status='ready' and m.deleted_at is null and public.can_study()));
insert into storage.buckets(id,name,public,file_size_limit) values('materials-quarantine','materials-quarantine',false,104857600) on conflict(id) do update set public=false,file_size_limit=104857600;
-- No client bucket policies. Server-issued signed upload capabilities are single-object.

create function public.create_material(p_key uuid,p_tool text,p_kind text,p_title text,p_input text,p_options jsonb,p_extension text default null,p_size bigint default 0)
 returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; path text;
begin
 if not public.can_study() then raise exception 'consent required';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select id into result from public.materials where user_id=auth.uid() and idempotency_key=p_key;
 if result is not null then
  if exists(select 1 from public.materials where id=result and (tool<>p_tool or kind<>p_kind or title<>p_title or input<>p_input or options<>p_options or declared_size<>p_size)) then raise exception 'idempotency conflict';end if;
  return result;
 end if;
 if (select count(*) from public.materials where user_id=auth.uid() and created_at>now()-interval '1 day')>=30 then raise exception 'daily quota';end if;
 if p_size<0 or p_size>104857600 or coalesce((select sum(declared_size) from public.materials where user_id=auth.uid() and deleted_at is null),0)+p_size>524288000 then raise exception 'storage quota';end if;
 if p_extension is null and (p_kind not in ('text','topic','url') or length(trim(p_input))=0) then raise exception 'invalid input';end if;
 if p_extension is not null and p_extension not in ('pdf','png','jpg','jpeg','webp','txt','md','docx','pptx') then raise exception 'invalid extension';end if;
 result=gen_random_uuid();
 if p_extension is not null then path=auth.uid()::text||'/'||result::text||'.'||p_extension;end if;
 insert into public.materials(id,user_id,idempotency_key,tool,kind,title,input,options,file_path,declared_size,status)
 values(result,auth.uid(),p_key,p_tool,p_kind,p_title,p_input,p_options,path,p_size,case when path is null then 'queued' else 'awaiting_upload' end);
 if path is null then insert into public.material_jobs(material_id) values(result);end if;
 return result;
end $$;
create function public.commit_material_upload(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.can_study() then raise exception 'consent required';end if;
 update public.materials set status='queued',updated_at=now() where id=p_id and user_id=auth.uid() and status='awaiting_upload' and deleted_at is null;
 if found then insert into public.material_jobs(material_id) values(p_id) on conflict do nothing;end if;
end $$;
create function public.change_material(p_id uuid,p_action text) returns void language plpgsql security definer set search_path='' as $$
declare m public.materials;
begin
 if not public.can_study() then raise exception 'consent required';end if;
 perform 1 from public.material_jobs where material_id=p_id for update;
 select * into m from public.materials where id=p_id and user_id=auth.uid() and deleted_at is null for update;
 if not found then raise exception 'not found';end if;
 if p_action='delete' then
  update public.materials set status='deleted',deleted_at=now(),updated_at=now(),input='',structure=null where id=p_id;
  delete from public.material_chunks where material_id=p_id;
  if m.file_path is not null then insert into public.storage_cleanup(object_path) values(m.file_path);end if;
 elsif p_action='cancel' then
  update public.materials set status='cancelled',updated_at=now() where id=p_id and status not in ('ready','failed','cancelled');
 else raise exception 'invalid action';end if;
 delete from public.material_jobs where material_id=p_id;
end $$;
create function public.confirm_material(p_id uuid,p_title text,p_sections jsonb) returns void language plpgsql security definer set search_path='' as $$
declare m public.materials; section jsonb;
begin
 if not public.can_study() or length(trim(p_title)) not between 1 and 160 or jsonb_typeof(p_sections)<>'array' or jsonb_array_length(p_sections)>100 then raise exception 'invalid confirmation';end if;
 select * into m from public.materials where id=p_id and user_id=auth.uid() and status='ready' and deleted_at is null for update;
 if not found then raise exception 'not ready';end if;
 if (select count(distinct value->>'id') from jsonb_array_elements(p_sections))<>jsonb_array_length(p_sections) then raise exception 'duplicate sections';end if;
 if jsonb_array_length(p_sections)<>jsonb_array_length(m.structure->'sections') then raise exception 'section mismatch';end if;
 for section in select value from jsonb_array_elements(p_sections) loop
  if length(trim(section->>'title')) not between 1 and 160 or not exists(select 1 from jsonb_array_elements(m.structure->'sections') s where s->>'id'=section->>'id' and s->>'pageStart'=section->>'pageStart' and s->>'pageEnd'=section->>'pageEnd') then raise exception 'source mismatch';end if;
 end loop;
 update public.materials set title=p_title,structure=jsonb_set(jsonb_set(structure,'{title}',to_jsonb(p_title)),'{sections}',p_sections),confirmed=true,updated_at=now() where id=p_id;
end $$;
create function public.claim_material_job() returns jsonb language plpgsql security definer set search_path='' as $$
declare job public.material_jobs; token uuid=gen_random_uuid();
begin
 update public.materials m set status='failed',error='workerInterrupted',updated_at=now() from public.material_jobs j where m.id=j.material_id and j.attempts>=3 and j.lease_until<now() and m.status not in ('ready','deleted','cancelled');
 update public.materials m set status='failed',error='consentRequired',updated_at=now() where m.status not in ('ready','deleted','cancelled','failed') and exists(select 1 from public.material_jobs j where j.material_id=m.id) and not exists(select 1 from public.users u where u.id=m.user_id and u.consent_status='approved' and u.deleted_at is null);
 delete from public.material_jobs j using public.materials m where m.id=j.material_id and (m.status in ('ready','deleted','cancelled','failed') or not exists(select 1 from public.users u where u.id=m.user_id and u.consent_status='approved' and u.deleted_at is null));
 select j.* into job from public.material_jobs j where j.available_at<=now() and (j.lease_until is null or j.lease_until<now()) and j.attempts<3 order by j.available_at for update skip locked limit 1;
 if not found then return null;end if;
 update public.material_jobs set attempts=attempts+1,lease_token=token,lease_until=now()+interval '90 seconds' where material_id=job.material_id;
 return jsonb_build_object('materialId',job.material_id,'leaseToken',token);
end $$;
create function public.heartbeat_material(p_id uuid,p_token uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.material_jobs j set lease_until=now()+interval '90 seconds' from public.materials m,public.users u where j.material_id=p_id and j.lease_token=p_token and j.lease_until>now() and m.id=j.material_id and m.status not in ('cancelled','deleted','ready','failed') and u.id=m.user_id and u.consent_status='approved' and u.deleted_at is null;
 return found;
end $$;
create function public.advance_material(p_id uuid,p_token uuid,p_status text,p_structure jsonb default null,p_chunks jsonb default null,p_error text default null,p_hash text default null) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_status not in ('scanning','extracting','structuring','ready','failed') then raise exception 'invalid stage';end if;
 perform 1 from public.material_jobs where material_id=p_id and lease_token=p_token and lease_until>now() for update;
 if not found then return false;end if;
 update public.materials m set status=p_status,structure=coalesce(p_structure,structure),error=p_error,file_hash=coalesce(p_hash,file_hash),updated_at=now() where m.id=p_id and m.status not in ('cancelled','deleted','ready','failed') and exists(select 1 from public.users u where u.id=m.user_id and u.consent_status='approved' and u.deleted_at is null);
 if not found then return false;end if;
 if p_status='ready' then
  delete from public.material_chunks where material_id=p_id;
  insert into public.material_chunks(material_id,index,text,page_start,page_end) select p_id,x.index,x.text,x.page_start,x.page_end from jsonb_to_recordset(p_chunks) as x(index integer,text text,page_start integer,page_end integer);
 end if;
 if p_status in ('ready','failed') then delete from public.material_jobs where material_id=p_id;end if;
 return true;
end $$;
create function public.cleanup_material_files() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.file_path is not null then insert into public.storage_cleanup(object_path) values(old.file_path);end if;
 return old;
end $$;
create trigger material_files_on_delete before delete on public.materials for each row execute function public.cleanup_material_files();
revoke all on function public.create_material(uuid,text,text,text,text,jsonb,text,bigint),public.commit_material_upload(uuid),public.change_material(uuid,text),public.confirm_material(uuid,text,jsonb) from public,anon;
grant execute on function public.create_material(uuid,text,text,text,text,jsonb,text,bigint),public.commit_material_upload(uuid),public.change_material(uuid,text),public.confirm_material(uuid,text,jsonb) to authenticated;
revoke all on function public.claim_material_job(),public.heartbeat_material(uuid,uuid),public.advance_material(uuid,uuid,text,jsonb,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.claim_material_job(),public.heartbeat_material(uuid,uuid),public.advance_material(uuid,uuid,text,jsonb,jsonb,text,text) to service_role;
commit;
