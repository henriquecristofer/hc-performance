
# HC Performance — secure starter MVP 1.0

A **runnable starter** for HC Performance (Next.js 15, React 19, TypeScript, Tailwind, Supabase). UI language: English. Dark Premium theme.

## Implemented now
- Email/password signup, sign-in, email confirmation support, automatic immutable profile role, role-specific dashboard redirects.
- Trainer: linked-student list, basic program creation, shared/private coaching notes.
- Student: basic program list, pre-workout energy check, start/finish workout, record weight and reps, post-workout fatigue, shared notes.
- SQL schema for **all 10 modules**, RLS policies for each table, access-control foundations.

## Scaffolded / NOT implemented yet
- Student invitation and approval UX; program workout-day editor; video upload/player and secure media access; charts; InBody file upload/OCR/AI; nutrition calculations and AI meal suggestions; automated AI check-in summaries; push notifications; production audit/retention workflows.
- There is **no live AI integration** in this package. InBody, Nutrition, and Analytics screens are placeholders. Do not advertise this as a finished production app.

## Installation
1. Install Node.js 20.9+ and npm.
2. Create a new Supabase project at https://supabase.com.
3. Open Supabase **SQL Editor**, paste and run `supabase/migrations/001_initial.sql` **once** on a fresh project.
4. Under **Authentication > Providers**, enable Email. For production, keep email confirmation enabled and configure SMTP. Under **URL Configuration**, set your development site URL (`http://localhost:3000`) and approved redirect URLs.
5. Copy `.env.example` to `.env.local`, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from your project API settings. The public/publishable key is safe for browser use; **never expose a service_role key**.
6. Run:

```bash
npm install
npm run dev
```

7. Open http://localhost:3000 and create one Trainer and one Student account. Confirm emails if enabled.
8. Run `002_secure_signup_and_indexes.sql` and `003_client_invites.sql`. Coaches then add clients from **Clients > New invite**: the client opens the invite link, creates an account and is linked automatically. The manual SQL below is only a fallback:

```sql
-- Replace the UUIDs below with the real IDs of the two test users.
insert into public.trainer_clients (trainer_id, client_id, status)
values ('TRAINER_UUID_HERE'::uuid, 'STUDENT_UUID_HERE'::uuid, 'active');
```

9. Add at least one exercise for logging via SQL Editor:

```sql
insert into public.exercises (trainer_id, name, muscle_group, equipment)
values ('TRAINER_UUID_HERE'::uuid, 'Incline Chest Press', 'Chest', 'Machine');
```

10. Sign in as trainer to create a program and notes; sign in as student to log sets and fatigue.

## Important security design
- RLS is enabled for all user tables. Profile roles cannot be edited through the browser. The client uses the anon/publishable key, never the service role key.
- Signup always creates an athlete (`student`) account; run `supabase/migrations/002_secure_signup_and_indexes.sql` so the database enforces this. Coach accounts are promoted by the administrator in the SQL Editor (see the comment in that file). A secure student-invitation flow is still to be built.
- Password reset: add `http://localhost:3000/reset-password` and your production `/reset-password` URL to Supabase > Authentication > URL Configuration > Redirect URLs.
- The UI role redirect is a convenience, **not a security boundary**. Database RLS is the actual authorization layer.
- The SQL Editor uses privileged access. Only an administrator should create `trainer_clients` links; never let users pick another person's UUID in a client-side form.
- **Before production**, add explicit storage policies for private InBody/video buckets, server-side AI processing with user authorization, consent/retention/deletion controls, medical-data safeguards, comprehensive RLS integration tests, rate limiting, backups and error monitoring.
- `nutrition_targets` is a data structure, not authorization for medical or dietetic practice. For minors, suppress automated weight-loss and macro prescriptions.
- Any media links from external providers require validation and permission. Do not make InBody scans publicly accessible.

## Next implementation milestones
1. Secure invite-only onboarding and student approval; automated role/RLS tests.
2. Workout-day and exercise editor, media upload with private storage.
3. Session history and interactive progress charts.
4. InBody document processing with human correction for uncertain fields; published educational AI analysis.
5. Coach nutrition guidance and optional general AI meal inspiration with consent, allergy handling and age restrictions.

## Production note
This starter intentionally prioritizes secure data modeling over feature breadth. Verify all permissions with separate real accounts before storing actual client health information.
