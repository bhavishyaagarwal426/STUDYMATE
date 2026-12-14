-- LOCAL disposable Supabase only, as postgres, after migrations 0001–0003.
begin;
insert into auth.users(id,email) values
 ('66666666-6666-4666-8666-666666666666','teacher-owner@example.invalid'),
 ('77777777-7777-4777-8777-777777777777','teacher-other@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','66666666-6666-4666-8666-666666666666',true);
select public.declare_age(18);
select set_config('studymate.test_source',public.create_material('88888888-8888-4888-8888-888888888888','learn','text','Test','A complete source sentence.','{}')::text,true);
reset role;
update public.materials set status='ready',confirmed=true,structure='{"pages":[{"number":1,"text":"A complete source sentence."}],"sections":[]}' where id=current_setting('studymate.test_source')::uuid;
set local role authenticated;
select set_config('studymate.test_lesson',public.reserve_lesson(current_setting('studymate.test_source')::uuid,'99999999-9999-4999-8999-999999999999')::text,true);
select set_config('studymate.plan_token',(public.claim_lesson_plan(current_setting('studymate.test_lesson')::uuid)->>'token'),true);
reset role;
select public.finish_lesson_plan(current_setting('studymate.test_lesson')::uuid,current_setting('studymate.plan_token')::uuid,'{"title":"Test","concepts":[{"id":"c1","title":"One","chunkIds":[],"mode":"read"}]}','{"ageBand":"adult"}','en');
set local role authenticated;
select set_config('studymate.step_claim',public.claim_lesson_step(current_setting('studymate.test_lesson')::uuid,0,'en','standard')::text,true);
do $$begin
 if public.claim_lesson_step(current_setting('studymate.test_lesson')::uuid,0,'en','standard')->>'state'<>'busy' then raise exception 'Duplicate generation was not locked';end if;
 begin
  perform public.finish_lesson_step((current_setting('studymate.step_claim')::jsonb->>'id')::uuid,(current_setting('studymate.step_claim')::jsonb->>'token')::uuid,'{}');
  raise exception 'User was allowed to publish model output';
 exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','77777777-7777-4777-8777-777777777777',true);
select public.declare_age(18);
do $$begin
 if (select count(*) from public.lessons)>0 then raise exception 'Lesson leaked across owners';end if;
 if (select count(*) from public.lesson_steps)>0 then raise exception 'Step leaked across owners';end if;
end$$;
reset role;
update public.users set consent_status='pending' where id='66666666-6666-4666-8666-666666666666';
do $$declare accepted boolean;begin
 accepted=public.finish_lesson_step((current_setting('studymate.step_claim')::jsonb->>'id')::uuid,(current_setting('studymate.step_claim')::jsonb->>'token')::uuid,'{}');
 if accepted then raise exception 'Revoked consent allowed publication';end if;
end$$;
rollback;
