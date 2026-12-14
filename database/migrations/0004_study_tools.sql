begin;

create table public.lesson_flashcards (
 id uuid primary key default gen_random_uuid(),
 lesson_id uuid not null references public.lessons(id) on delete cascade,
 ordinal integer not null check(ordinal between 0 and 11),
 front text not null check(length(front) between 1 and 1200),
 back text not null check(length(back) between 1 and 1200),
 citations jsonb not null default '[]' check(jsonb_typeof(citations)='array' and jsonb_array_length(citations)<=5),
 due_at timestamptz not null default now(),
 interval_days numeric(8,2) not null default 0 check(interval_days>=0),
 ease_factor numeric(4,2) not null default 2.50 check(ease_factor between 1.30 and 3.50),
 repetitions integer not null default 0 check(repetitions>=0),
 last_rating text check(last_rating in ('again','hard','good','easy')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(lesson_id,ordinal)
);
create index lesson_flashcards_due on public.lesson_flashcards(due_at);

create table public.lesson_quizzes (
 id uuid primary key default gen_random_uuid(),
 lesson_id uuid not null references public.lessons(id) on delete cascade,
 questions jsonb not null check(jsonb_typeof(questions)='array' and jsonb_array_length(questions)=8),
 created_at timestamptz not null default now(),
 unique(lesson_id)
);

create table public.quiz_attempts (
 id uuid primary key default gen_random_uuid(),
 quiz_id uuid not null references public.lesson_quizzes(id) on delete cascade,
 lesson_id uuid not null references public.lessons(id) on delete cascade,
 user_id uuid not null references public.users(id) on delete cascade,
 score integer not null check(score>=0),
 total integer not null check(total between 5 and 10 and score<=total),
 answers jsonb not null check(jsonb_typeof(answers)='array' and jsonb_array_length(answers)=total),
 created_at timestamptz not null default now()
);
create index quiz_attempts_owner_recent on public.quiz_attempts(user_id,created_at desc);

alter table public.lesson_flashcards enable row level security;
alter table public.lesson_quizzes enable row level security;
alter table public.quiz_attempts enable row level security;
revoke all on public.lesson_flashcards,public.lesson_quizzes,public.quiz_attempts from anon,authenticated;
grant select on public.lesson_flashcards,public.quiz_attempts to authenticated;
grant all on public.lesson_flashcards,public.lesson_quizzes,public.quiz_attempts to service_role;
create policy own_flashcards on public.lesson_flashcards for select to authenticated using(public.owns_lesson(lesson_id));
create policy own_quizzes on public.lesson_quizzes for select to authenticated using(public.owns_lesson(lesson_id));
create policy own_quiz_attempts on public.quiz_attempts for select to authenticated using(user_id=auth.uid() and public.owns_lesson(lesson_id));

create function public.review_lesson_flashcard(p_id uuid,p_rating text) returns timestamptz
language plpgsql security definer set search_path='' as $$
declare card public.lesson_flashcards; next_interval numeric; next_ease numeric;
begin
 if p_rating not in ('again','hard','good','easy') or not exists(select 1 from public.lesson_flashcards f where f.id=p_id and public.owns_lesson(f.lesson_id)) then raise exception 'not allowed';end if;
 select * into card from public.lesson_flashcards where id=p_id for update;
 next_ease=greatest(1.30,least(3.50,card.ease_factor+case p_rating when 'again' then -0.20 when 'hard' then -0.15 when 'easy' then 0.15 else 0 end));
 next_interval=case p_rating
  when 'again' then 0
  when 'hard' then greatest(1,case when card.repetitions=0 then 1 else round(card.interval_days*1.20) end)
  when 'good' then case card.repetitions when 0 then 1 when 1 then 3 else greatest(1,round(card.interval_days*card.ease_factor)) end
  else case when card.repetitions=0 then 2 else greatest(2,round(card.interval_days*next_ease)) end
 end;
 update public.lesson_flashcards set
  due_at=now()+case when p_rating='again' then interval '10 minutes' else make_interval(days=>next_interval::integer) end,
  interval_days=next_interval,ease_factor=next_ease,
  repetitions=case when p_rating='again' then 0 else card.repetitions+1 end,
  last_rating=p_rating,updated_at=now()
 where id=p_id;
 return (select due_at from public.lesson_flashcards where id=p_id);
end $$;
revoke all on function public.review_lesson_flashcard(uuid,text) from public,anon;
grant execute on function public.review_lesson_flashcard(uuid,text) to authenticated;

commit;
