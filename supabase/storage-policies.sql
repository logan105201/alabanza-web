-- Run this in Supabase SQL Editor after enabling RLS for storage.objects.
-- It keeps files readable by everyone, but only Supabase Auth users can upload,
-- update, or delete files in the "alabanza" bucket.

create policy "Public read alabanza files"
on storage.objects
for select
using (bucket_id = 'alabanza');

create policy "Authenticated upload alabanza files"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'alabanza');

create policy "Authenticated update alabanza files"
on storage.objects
for update
to authenticated
using (bucket_id = 'alabanza')
with check (bucket_id = 'alabanza');

create policy "Authenticated delete alabanza files"
on storage.objects
for delete
to authenticated
using (bucket_id = 'alabanza');
