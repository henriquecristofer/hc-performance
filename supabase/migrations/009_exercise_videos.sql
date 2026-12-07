-- 009: Exercise demonstration videos
-- - Coaches can attach videos/images to the built-in exercises too
--   (trainer_id null, e.g. the ones created by the Workout Library), not only
--   to their own.
-- - Makes sure the private "exercise-media" bucket exists with the right limits
--   and that clients can watch the videos (signed URLs).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-media', 'exercise-media', false, 52428800,
        array['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
    set file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

-- Table rows -----------------------------------------------------------------
drop policy if exists media_insert on public.exercise_media;
create policy media_insert on public.exercise_media
    for insert to authenticated
    with check (public.is_trainer() and exists (
        select 1 from public.exercises e
        where e.id = exercise_id and (e.trainer_id = (select auth.uid()) or e.trainer_id is null)));

drop policy if exists media_update on public.exercise_media;
create policy media_update on public.exercise_media
    for update to authenticated
    using (public.is_trainer() and exists (
        select 1 from public.exercises e
        where e.id = exercise_id and (e.trainer_id = (select auth.uid()) or e.trainer_id is null)))
    with check (public.is_trainer());

drop policy if exists media_delete on public.exercise_media;
create policy media_delete on public.exercise_media
    for delete to authenticated
    using (public.is_trainer() and exists (
        select 1 from public.exercises e
        where e.id = exercise_id and (e.trainer_id = (select auth.uid()) or e.trainer_id is null)));

-- Files: "<coach id>/<exercise id>/<file>" ------------------------------------
drop policy if exists exercise_media_files_read on storage.objects;
create policy exercise_media_files_read on storage.objects
    for select to authenticated
    using (bucket_id = 'exercise-media');

drop policy if exists exercise_media_files_insert on storage.objects;
create policy exercise_media_files_insert on storage.objects
    for insert to authenticated
    with check (bucket_id = 'exercise-media' and public.is_trainer()
        and split_part(name, '/', 1) = (select auth.uid())::text);

drop policy if exists exercise_media_files_delete on storage.objects;
create policy exercise_media_files_delete on storage.objects
    for delete to authenticated
    using (bucket_id = 'exercise-media' and public.is_trainer()
        and split_part(name, '/', 1) = (select auth.uid())::text);
