begin;
create table public.lessons (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.users(id) on delete cascade,
 material_id uuid not null references public.materials(id) on delete cascade,idempotency_key uuid not null,
 source_offset integer not null default 0 check(source_offset between 0 and 50000),next_offset integer,total_units integer not null default 0,title text not null default '',outline jsonb,profile jsonb,language text not null default 'en',
 status text not null default 'draft' check(status in ('draft','planning','ready','failed')),
 plan_token uuid,plan_until timestamptz,prompt_version text not null default '1.0.0',created_at timestamptz not null default now(),
 unique(user_id,idempotency_key)
);
create index lessons_owner_recent on public.lessons(user_id,created_at desc);
create table public.lesson_steps (
 id uuid primary key default gen_random_uuid(),lesson_id uuid not null references public.lessons(id) on delete cascade,
 ordinal integer not null check(ordinal between 0 and 11),language text not null check(language in ('en','hi','mr','bn','ta','te','kn','ml','gu','pa','or','ur')),
 approach text not null check(approach in ('standard','simpler','detailed','example','analogy','regional')),
 status text not null default 'pending' check(status in ('pending','ready')),content jsonb,lease_token uuid not null default gen_random_uuid(),lease_until timestamptz not null default now()+interval '5 minutes',
 created_at timestamptz not null default now(),unique(lesson_id,ordinal,language,approach)
);
create table public.lesson_progress (
 user_id uuid not null references public.users(id) on delete cascade,lesson_id uuid not null references public.lessons(id) on delete cascade,
 progress jsonb not null default '{}',updated_at timestamptz not null default now(),primary key(user_id,lesson_id),
 check(jsonb_typeof(progress)='object' and octet_length(progress::text)<=30000)
);
create table public.doubts (
 id uuid primary key default gen_random_uuid(),lesson_id uuid not null references public.lessons(id) on delete cascade,
 ordinal integer not null,question text not null check(length(question)<=1000),answer jsonb not null,created_at timestamptz not null default now()
);
create index doubts_lesson_time on public.doubts(lesson_id,created_at desc);
create table public.feedback (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.users(id) on delete cascade,
 lesson_id uuid not null references public.lessons(id) on delete cascade,ordinal integer not null,
 rating text not null check(rating in ('helpful','unhelpful','mistake')),comment text not null default '' check(length(comment)<=1000),created_at timestamptz not null default now()
);
create table public.ai_usage (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.users(id) on delete cascade,
 provider text not null,model text not null,feature text not null,units integer not null check(units>0),tokens_in integer,tokens_out integer,
 state text not null default 'reserved' check(state in ('reserved','complete','uncertain')),created_at timestamptz not null default now()
);
create index ai_usage_owner_day on public.ai_usage(user_id,created_at desc);
create function public.owns_lesson(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.lessons l join public.materials m on m.id=l.material_id where l.id=p_id and l.user_id=auth.uid() and m.deleted_at is null and public.can_study())
$$;
alter table public.lessons enable row level security;
alter table public.lesson_steps enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.doubts enable row level security;
alter table public.feedback enable row level security;
alter table public.ai_usage enable row level security;
revoke all on public.lessons,public.lesson_steps,public.lesson_progress,public.doubts,public.feedback,public.ai_usage from anon,authenticated;
grant select on public.lessons,public.lesson_steps,public.lesson_progress,public.doubts,public.feedback,public.ai_usage to authenticated;
grant all on public.lessons,public.lesson_steps,public.lesson_progress,public.doubts,public.feedback,public.ai_usage to service_role;
create policy own_lessons on public.lessons for select to authenticated using(public.owns_lesson(id));
create policy own_steps on public.lesson_steps for select to authenticated using(public.owns_lesson(lesson_id));
create policy own_progress on public.lesson_progress for select to authenticated using(user_id=auth.uid() and public.owns_lesson(lesson_id));
create policy own_doubts on public.doubts for select to authenticated using(public.owns_lesson(lesson_id));
create policy own_feedback on public.feedback for select to authenticated using(user_id=auth.uid() and public.owns_lesson(lesson_id));
create policy own_usage on public.ai_usage for select to authenticated using(user_id=auth.uid() and public.can_study());

create function public.reserve_lesson(p_material uuid,p_key uuid,p_offset integer default 0) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if p_offset not between 0 and 50000 then raise exception 'invalid offset';end if;
 if not public.can_study() or not exists(select 1 from public.materials where id=p_material and user_id=auth.uid() and status='ready' and confirmed and deleted_at is null) then raise exception 'source not ready';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,4));
 select id into result from public.lessons where user_id=auth.uid() and idempotency_key=p_key and material_id=p_material and source_offset=p_offset;
 if result is not null then return result;end if;
 if (select count(*) from public.lessons where user_id=auth.uid() and created_at>now()-interval '1 day')>=3 then raise exception 'lesson limit';end if;
 insert into public.lessons(user_id,material_id,idempotency_key,source_offset) values(auth.uid(),p_material,p_key,p_offset) returning id into result;
 return result;
end $$;
create function public.claim_lesson_plan(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare l public.lessons;token uuid=gen_random_uuid();
begin
 if not public.owns_lesson(p_id) then raise exception 'not allowed';end if;
 select * into l from public.lessons where id=p_id for update;
 if l.status='ready' then return jsonb_build_object('state','ready');end if;
 if l.status='planning' and l.plan_until>now() then return jsonb_build_object('state','busy');end if;
 update public.lessons set status='planning',plan_token=token,plan_until=now()+interval '5 minutes' where id=p_id;
 return jsonb_build_object('state','claimed','token',token);
end $$;
create function public.finish_lesson_plan(p_id uuid,p_token uuid,p_outline jsonb,p_profile jsonb,p_language text,p_next_offset integer default null,p_total integer default 0) returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.lessons l set next_offset=p_next_offset,total_units=p_total,outline=p_outline,profile=p_profile,language=p_language,title=p_outline->>'title',status='ready'
 where l.id=p_id and l.status='planning' and l.plan_token=p_token and l.plan_until>now()
 and exists(select 1 from public.users u,public.materials m where u.id=l.user_id and u.consent_status='approved' and u.deleted_at is null and m.id=l.material_id and m.deleted_at is null and m.status='ready' and m.confirmed);
 return found;
end $$;
create function public.claim_lesson_step(p_id uuid,p_ordinal integer,p_language text,p_approach text) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.lesson_steps;token uuid=gen_random_uuid();
begin
 if not public.owns_lesson(p_id) or not exists(select 1 from public.lessons where id=p_id and status='ready' and p_ordinal>=0 and p_ordinal<jsonb_array_length(outline->'concepts')) then raise exception 'invalid step';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,4));
 select * into s from public.lesson_steps where lesson_id=p_id and ordinal=p_ordinal and language=p_language and approach=p_approach for update;
 if found then
  if s.status='ready' then return jsonb_build_object('state','ready','id',s.id);end if;
  if s.lease_until>now() then return jsonb_build_object('state','busy');end if;
 else
  if (select count(*) from public.lesson_steps where lesson_id=p_id)>=100 then raise exception 'variant limit';end if;
  insert into public.lesson_steps(lesson_id,ordinal,language,approach) values(p_id,p_ordinal,p_language,p_approach) returning * into s;
 end if;
 update public.lesson_steps set lease_token=token,lease_until=now()+interval '5 minutes',status='pending' where id=s.id;
 return jsonb_build_object('state','claimed','id',s.id,'token',token);
end $$;
create function public.finish_lesson_step(p_id uuid,p_token uuid,p_content jsonb) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if jsonb_typeof(p_content)<>'object' or octet_length(p_content::text)>65000 then raise exception 'invalid content';end if;
 update public.lesson_steps s set content=p_content,status='ready' where s.id=p_id and s.status='pending' and s.lease_token=p_token and s.lease_until>now()
 and exists(select 1 from public.lessons l,public.users u,public.materials m where l.id=s.lesson_id and u.id=l.user_id and u.consent_status='approved' and u.deleted_at is null and m.id=l.material_id and m.deleted_at is null);
 return found;
end $$;
create function public.save_lesson_progress(p_id uuid,p_progress jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.owns_lesson(p_id) then raise exception 'not allowed';end if;
 insert into public.lesson_progress(user_id,lesson_id,progress) values(auth.uid(),p_id,p_progress) on conflict(user_id,lesson_id) do update set progress=excluded.progress,updated_at=now();
end $$;
create function public.reserve_ai_call(p_user uuid,p_provider text,p_model text,p_feature text,p_units integer) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if p_units not between 1 and 20000 or not exists(select 1 from public.users where id=p_user and consent_status='approved' and deleted_at is null) then raise exception 'not allowed';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,5));
 if coalesce((select sum(units) from public.ai_usage where user_id=p_user and created_at>now()-interval '1 day'),0)+p_units>100000 then raise exception 'daily AI limit';end if;
 insert into public.ai_usage(user_id,provider,model,feature,units) values(p_user,p_provider,p_model,p_feature,p_units) returning id into result;return result;
end $$;
create function public.purge_material_lessons() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.deleted_at is not null and old.deleted_at is null then delete from public.lessons where material_id=new.id;end if;return new;
end $$;
create trigger material_lesson_cleanup after update of deleted_at on public.materials for each row execute function public.purge_material_lessons();
revoke all on function public.owns_lesson(uuid),public.reserve_lesson(uuid,uuid,integer),public.claim_lesson_plan(uuid),public.claim_lesson_step(uuid,integer,text,text),public.save_lesson_progress(uuid,jsonb) from public,anon;
grant execute on function public.owns_lesson(uuid),public.reserve_lesson(uuid,uuid,integer),public.claim_lesson_plan(uuid),public.claim_lesson_step(uuid,integer,text,text),public.save_lesson_progress(uuid,jsonb) to authenticated;
revoke all on function public.finish_lesson_plan(uuid,uuid,jsonb,jsonb,text,integer,integer),public.finish_lesson_step(uuid,uuid,jsonb),public.reserve_ai_call(uuid,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.finish_lesson_plan(uuid,uuid,jsonb,jsonb,text,integer,integer),public.finish_lesson_step(uuid,uuid,jsonb),public.reserve_ai_call(uuid,text,text,text,integer) to service_role;
commit;
