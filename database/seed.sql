-- Local/disposable projects only. First create and verify demo@studymate.local
-- through Auth (or the local Supabase dashboard). This script never creates a password.
begin;
do $$
declare demo_id uuid;
begin
 select id into demo_id from auth.users where lower(email)='demo@studymate.local';
 if demo_id is null then
  raise notice 'No demo account found. Create demo@studymate.local in local Supabase Auth, then rerun the seed.';
  return;
 end if;
 update public.users set name='Demo learner',nickname='Asha',age_years=18,
   consent_status='approved',onboarding_step=6 where id=demo_id;
 update public.profiles set education='{"level":"school","grade":"10","rating":"beginner"}',
   languages='{"interfaceLanguage":"en","teachingLanguage":"hi","mixedMode":true}',
   study='{"style":"visual","dailyGoal":30,"personality":"calm","speed":"slow"}' where user_id=demo_id;
end $$;
commit;
