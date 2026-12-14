# Phase 5 — Practice and revision

## Delivered source

- Saved flashcards are created from completed lesson understanding checks, keeping their answers aligned with the explanations already shown.
- Review ratings (`Again`, `Hard`, `Good`, `Easy`) schedule the next due time in PostgreSQL. The review queue is available at `/{locale}/revision` and uses a ten-minute retry for `Again` plus increasing day intervals for successful recall.
- A full practice quiz contains eight source-grounded, single-choice questions. The server validates citations, verifies the generated set, moderates it, grades submissions, and stores attempts.
- Lesson exports download as Markdown or JSON. They include lesson content, notes, flashcards, quizzes, attempts, and source quotations. Exports are generated for the authenticated lesson owner and are not stored as public files.
- The new tables use lesson ownership RLS. Flashcard scheduling uses a narrowly scoped database function; quiz answers are not returned to the browser until grading.

## Setup

Apply `database/migrations/0004_study_tools.sql` after migrations `0001`–`0003` in a disposable Supabase project first. The web server needs its existing Supabase service-role key for private writes and quiz answer storage; never expose it to the browser. Live quizzes use the same server-side provider setup as live teaching: set `AI_PROVIDER`, `AI_MODEL`, and the matching `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY`. `AI_VERIFY_MODEL` can select a separate verification model. For a local OpenAI-compatible provider, use `AI_PROVIDER=local`, `AI_MODEL`, and optional `AI_LOCAL_URL` / `AI_LOCAL_KEY`. Keep all provider keys server-side. Flashcards and exports use saved lesson data; due reviews require the migration and an authenticated account.

No new environment variables are required. Quiz generation uses the configured teaching and verification models and consumes the existing daily AI allowance. A source should be confirmed and taught before making lesson flashcards. Quiz generation sends the lesson outline and referenced source chunks to the configured model provider.

## Verification still required

Run `pnpm check`, install Chromium and run `pnpm test:e2e`, then apply migrations `0001`–`0004` to a disposable Supabase database and exercise owner isolation, review scheduling, quiz scoring, and exports with two test accounts. Live AI checks require provider credentials. These checks were not run while implementing this phase.

The review schedule is intentionally simple and is not a guarantee of learning outcomes. Quiz generation can fail if the provider returns invalid or unsupported content; failed generation does not create a quiz. Review important answers against the quoted source. The Markdown and JSON downloads contain personal notes and learning history; keep downloaded files private.
