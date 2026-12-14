begin;
create extension if not exists pgcrypto;

create table public.users (
 id uuid primary key references auth.users(id) on delete cascade,
 email text not null,
 age_years smallint check(age_years between 5 and 120),
 name text not null default '' check(length(name)<=100),
 nickname text not null default '' check(length(nickname)<=40),
 gender text not null default 'unspecified' check(gender in ('unspecified','female','male','other')),
 avatar text not null default 'leaf' check(avatar in ('leaf','star','book','planet','flower','sun')),
 role text not null default 'student' check(role in ('student','teacher','admin')),
 plan text not null default 'free',
 consent_status text not null default 'pending' check(consent_status in ('pending','approved')),
 consent_flags jsonb not null default '{}',
 onboarding_step smallint not null default 1 check(onboarding_step between 1 and 6),
 created_at timestamptz not null default now(),
 last_login timestamptz,
 deleted_at timestamptz
);
create unique index users_active_email on public.users(lower(email)) where deleted_at is null;
create table public.profiles (
 user_id uuid primary key references public.users(id) on delete cascade,
 education jsonb not null default '{}',
 languages jsonb not null default '{"interfaceLanguage":"en","teachingLanguage":"en","mixedMode":false}',
 study jsonb not null default '{}',
 updated_at timestamptz not null default now(),
 check(jsonb_typeof(education)='object' and octet_length(education::text)<=12000),
 check(jsonb_typeof(languages)='object' and octet_length(languages::text)<=2000),
 check(jsonb_typeof(study)='object' and octet_length(study::text)<=4000)
);
create table public.preferences (
 user_id uuid primary key references public.users(id) on delete cascade,
 comfort jsonb not null default '{}',
 updated_at timestamptz not null default now(),
 check(jsonb_typeof(comfort)='object' and octet_length(comfort::text)<=2000)
);
create table public.referral_sources (
 user_id uuid primary key references public.users(id) on delete cascade,
 source text not null default 'skip' check(length(source)<=30),
 detail text not null default '' check(length(detail)<=200),
 referral_code_used text not null default '' check(length(referral_code_used)<=40)
);
create table public.guardian_consents (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.users(id) on delete cascade,
 guardian_email text not null check(length(guardian_email)<=254),
 token_hash text not null unique,
 expires_at timestamptz not null,
 approved_at timestamptz,
 revoked_at timestamptz,
 created_at timestamptz not null default now()
);
create index guardian_consents_owner on public.guardian_consents(user_id,created_at desc);
create table public.audit_logs (
 id bigint generated always as identity primary key,
 user_id uuid references public.users(id) on delete set null,
 action text not null,
 created_at timestamptz not null default now()
);
create index audit_logs_owner_time on public.audit_logs(user_id,created_at desc);

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 -- Public auth metadata is not authority for age, consent, role, or plan.
 insert into public.users(id,email) values(new.id,coalesce(new.email,''));
 insert into public.profiles(user_id) values(new.id);
 insert into public.preferences(user_id) values(new.id);
 insert into public.referral_sources(user_id) values(new.id);
 return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create function public.can_study() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.users where id=auth.uid() and consent_status='approved' and deleted_at is null)
$$;

alter table public.users enable row level security;
alter table public.profiles enable row level security;
alter table public.preferences enable row level security;
alter table public.referral_sources enable row level security;
alter table public.guardian_consents enable row level security;
alter table public.audit_logs enable row level security;
create policy own_user_read on public.users for select to authenticated using(id=auth.uid() and deleted_at is null);
create policy own_profile_read on public.profiles for select to authenticated using(user_id=auth.uid() and public.can_study());
create policy own_preferences_read on public.preferences for select to authenticated using(user_id=auth.uid() and public.can_study());
create policy own_preferences_update on public.preferences for update to authenticated using(user_id=auth.uid() and public.can_study()) with check(user_id=auth.uid() and public.can_study());
create policy own_referral_read on public.referral_sources for select to authenticated using(user_id=auth.uid() and public.can_study());
-- No direct user/profile/consent writes: only narrowly scoped functions below.
revoke all on public.users,public.profiles,public.preferences,public.referral_sources from anon,authenticated;
grant select on public.users,public.profiles,public.preferences,public.referral_sources to authenticated;
grant update(comfort,updated_at) on public.preferences to authenticated;
revoke all on public.guardian_consents,public.audit_logs from anon,authenticated;

create function public.declare_age(p_age integer) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_age not between 5 and 120 then raise exception 'invalid age';end if;
 update public.users set age_years=p_age,consent_status=case when p_age>=18 then 'approved' else 'pending' end,
 consent_flags=jsonb_build_object('termsVersion','2026-12-v1','termsAcceptedAt',now(),'ageDeclaredAt',now())
 where id=auth.uid() and age_years is null and deleted_at is null;
 if not found then raise exception 'age already declared';end if;
 insert into public.audit_logs(user_id,action) values(auth.uid(),'age_declared');
end $$;

create function public.save_onboarding(p_step integer,p_data jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.can_study() or p_step not between 1 and 5 or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>12000 then raise exception 'not allowed';end if;
 if p_step>1 and not exists(select 1 from public.users where id=auth.uid() and length(trim(name))>0) then raise exception 'name required';end if;
 if p_step=1 then
  if length(trim(coalesce(p_data->>'name','')))=0 then raise exception 'name required';end if;
  update public.users set name=p_data->>'name',nickname=coalesce(p_data->>'nickname',''),gender=coalesce(p_data->>'gender','unspecified'),avatar=coalesce(p_data->>'avatar','leaf') where id=auth.uid();
 elsif p_step=2 then update public.profiles set education=p_data,updated_at=now() where user_id=auth.uid();
 elsif p_step=3 then update public.profiles set languages=p_data,updated_at=now() where user_id=auth.uid();
 elsif p_step=4 then update public.referral_sources set source=coalesce(p_data->>'source','skip'),detail=coalesce(p_data->>'detail',''),referral_code_used=coalesce(p_data->>'code','') where user_id=auth.uid();
 elsif p_step=5 then update public.profiles set study=p_data,updated_at=now() where user_id=auth.uid();
 end if;
 update public.users set onboarding_step=greatest(onboarding_step,p_step+1) where id=auth.uid();
end $$;

-- These functions require the service role and are called only after app authorization.
create function public.approve_guardian(p_hash text) returns boolean language plpgsql security definer set search_path='' as $$
declare owner_id uuid;
begin
 update public.guardian_consents set approved_at=now() where token_hash=p_hash and expires_at>now() and approved_at is null and revoked_at is null returning user_id into owner_id;
 if owner_id is null then return false;end if;
 update public.users set consent_status='approved',consent_flags=consent_flags||jsonb_build_object('guardianApprovedAt',now(),'consentVersion','2026-12-v1') where id=owner_id and deleted_at is null;
 update public.guardian_consents set revoked_at=now() where user_id=owner_id and approved_at is null;
 insert into public.audit_logs(user_id,action) values(owner_id,'guardian_approved');
 return true;
end $$;
create function public.revoke_guardian(p_hash text) returns boolean language plpgsql security definer set search_path='' as $$
declare owner_id uuid;
begin
 update public.guardian_consents set revoked_at=now() where token_hash=p_hash and approved_at is not null and revoked_at is null returning user_id into owner_id;
 if owner_id is null then return false;end if;
 update public.users set consent_status='pending' where id=owner_id;
 update public.guardian_consents set revoked_at=now() where user_id=owner_id and revoked_at is null;
 insert into public.audit_logs(user_id,action) values(owner_id,'guardian_revoked');
 return true;
end $$;
revoke all on function public.revoke_guardian(text) from public,anon,authenticated;
grant execute on function public.revoke_guardian(text) to service_role;
revoke all on function public.approve_guardian(text) from public,anon,authenticated;
grant execute on function public.approve_guardian(text) to service_role;
revoke all on function public.declare_age(integer),public.save_onboarding(integer,jsonb),public.can_study() from public,anon;
grant execute on function public.declare_age(integer),public.save_onboarding(integer,jsonb),public.can_study() to authenticated;
commit;
