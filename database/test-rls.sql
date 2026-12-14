-- Run against LOCAL Supabase with psql as postgres, after migrations. Always rolls back.
begin;
insert into auth.users(id,email) values
 ('11111111-1111-4111-8111-111111111111','rls-one@example.invalid'),
 ('22222222-2222-4222-8222-222222222222','rls-two@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$begin
 if (select count(*) from public.users)<>1 then raise exception 'User isolation failed';end if;
 if (select count(*) from public.profiles)<>0 then raise exception 'Pending account accessed profile';end if;
 begin
  perform public.save_onboarding(1,'{"name":"Not yet"}');
  raise exception 'Consent gate failed';
 exception when raise_exception then if sqlerrm='Consent gate failed' then raise;end if;end;
end$$;
select public.declare_age(18);
select public.save_onboarding(1,'{"name":"Test learner","nickname":"Test","gender":"unspecified","avatar":"leaf"}');
do $$begin
 if (select count(*) from public.profiles)<>1 then raise exception 'Own profile unavailable';end if;
 begin
  update public.users set role='admin';
  raise exception 'Privilege escalation allowed';
 exception when insufficient_privilege then null;end;
 begin
  perform public.declare_age(30);
  raise exception 'Age redeclaration allowed';
 exception when raise_exception then if sqlerrm='Age redeclaration allowed' then raise;end if;end;
end$$;
reset role;
rollback;
