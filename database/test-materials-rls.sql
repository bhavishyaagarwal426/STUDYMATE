-- Run as postgres on LOCAL disposable Supabase after both migrations. Always rolls back.
begin;
insert into auth.users(id,email) values
 ('33333333-3333-4333-8333-333333333333','materials-one@example.invalid'),
 ('44444444-4444-4444-8444-444444444444','materials-two@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
do $$ begin
 begin
  perform public.create_material('55555555-5555-4555-8555-555555555555','learn','text','Example','Some source','{}');
  raise exception 'Pending consent was bypassed';
 exception when raise_exception then if sqlerrm='Pending consent was bypassed' then raise;end if;end;
end $$;
select public.declare_age(18);
do $$ declare a uuid;b uuid;begin
 a=public.create_material('55555555-5555-4555-8555-555555555555','learn','text','Example','Some source','{}');
 b=public.create_material('55555555-5555-4555-8555-555555555555','learn','text','Example','Some source','{}');
 if a<>b or (select count(*) from public.materials)<>1 then raise exception 'Idempotency failed';end if;
end $$;
do $$ begin
 begin
  perform count(*) from public.material_jobs;
  raise exception 'Job table exposed';
 exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
select public.declare_age(18);
do $$ begin
 if (select count(*) from public.materials)<>0 then raise exception 'Cross-user material exposure';end if;
end $$;
reset role;
-- Worker capabilities are service-only. Claim, cancel as owner, then prove the lease
-- cannot publish a stale ready result. Job id and lease token are kept server-side.
do $$ declare job jsonb;accepted boolean;begin
 job=public.claim_material_job();
 if job is null then raise exception 'Atomic job was not created';end if;
 perform set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
 perform public.change_material((job->>'materialId')::uuid,'cancel');
 accepted=public.advance_material((job->>'materialId')::uuid,(job->>'leaseToken')::uuid,'ready','{}','[]');
 if accepted then raise exception 'Stale lease overwrote cancellation';end if;
end $$;
rollback;
