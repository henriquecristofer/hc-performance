'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';
import { fetchAllExercises } from '@/lib/exercises';
import BulkVideoImport from '@/components/BulkVideoImport';
import ExerciseMediaView from '@/components/ExerciseMedia';

type Exercise = {
  id: string;
  name: string;
  name_pt?: string | null;
  muscle_group: string | null;
  equipment: string | null;
  instructions: string | null;
};
type ExerciseMedia = {
  id: string;
  exercise_id: string;
  kind: string;
  storage_path: string | null;
  external_url: string | null;
  sort_order: number;
};

export default function ExerciseLibrary() {
  const { t } = useT();
  const [exercises, setExercises] = useState<Exercise[]>([]);
const [media, setMedia] = useState<ExerciseMedia[]>([]);
const [selectedExerciseId, setSelectedExerciseId] = useState('');
const [mediaFile, setMediaFile] = useState<File | null>(null);
const [externalUrl, setExternalUrl] = useState('');
const [uploading, setUploading] = useState(false);
const [mediaMessage, setMediaMessage] = useState('');
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipmentFilter, setEquipmentFilter] = useState('');
  const [name, setName] = useState('');
  const [group, setGroup] = useState('');
  const [equipment, setEquipment] = useState('');
  const [instructions, setInstructions] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
const [editingId, setEditingId] = useState<string | null>(null);
function startEditing(exercise: Exercise) {
  setEditingId(exercise.id);
  setName(exercise.name);
  setGroup(exercise.muscle_group || '');
  setEquipment(exercise.equipment || '');
  setInstructions(exercise.instructions || '');
  setMessage('');
}
async function deleteExercise(exercise: Exercise) {
  if (saving) return;

  const confirmed = window.confirm(
    t('Are you sure you want to delete {name}?', { name: exercise.name })
  );

  if (!confirmed) return;

  setSaving(true);
  setMessage('');

  try {
    const { data, error } = await supabase()
      .from('exercises')
      .delete()
      .eq('id', exercise.id)
      .select('id');

    if (error) {
      if (error.code === '23503') {
        setMessage(
          t('Cannot delete: this exercise is linked to training records.')
        );
      } else {
        setMessage(error.message);
      }
      return;
    }

    if (!data?.length) {
      setMessage(t('You cannot delete this exercise.'));
      return;
    }

    setMessage(t('Exercise deleted successfully.'));
    await loadExercises();

  } catch {
    setMessage(t('Unable to delete exercise.'));
  } finally {
    setSaving(false);
  }
}
async function uploadMedia() {
  if (!selectedExerciseId || !mediaFile) {
    setMediaMessage(t('Select an exercise and a file.'));
    return;
  }

  if (mediaFile.size > 50 * 1024 * 1024) {
    setMediaMessage(t('File is larger than 50 MB. Record a shorter clip (5-15 seconds is ideal).'));
    return;
  }

  const allowedTypes = [
    'video/mp4',
    'video/quicktime',
    'image/jpeg',
    'image/png',
    'image/webp'
  ];

  if (!allowedTypes.includes(mediaFile.type)) {
    setMediaMessage(t('Use an MP4/MOV video or a JPG/PNG image.'));
    return;
  }

  setUploading(true);
  setMediaMessage('');

  try {
    const client = supabase();

    const { data: { user }, error: authError } =
      await client.auth.getUser();

    if (authError || !user) {
      throw new Error(t('Sign in again.'));
    }

    const exerciseId = selectedExerciseId;

    const fileName = mediaFile.name.replace(
      /[^a-zA-Z0-9._-]/g, '_'
    );

    const path =
      `${user.id}/${exerciseId}/${crypto.randomUUID()}-${fileName}`;

    const { error: uploadError } = await client.storage
      .from('exercise-media')
      .upload(path, mediaFile, {
        contentType: mediaFile.type,
        upsert: false
      });

    if (uploadError) throw uploadError;

    const { error: insertError } = await client
      .from('exercise_media')
      .insert({
        exercise_id: exerciseId,
        kind: mediaFile.type.startsWith('video/')
          ? 'video'
          : 'image',
        storage_path: path,
        external_url: null,
        sort_order: 0
      });

    if (insertError) {
      const { error: cleanupError } = await client.storage
        .from('exercise-media')
        .remove([path]);

      if (cleanupError) {
        throw new Error(
          `${insertError.message}. File cleanup failed.`
        );
      }

      throw insertError;
    }

    setMediaFile(null);
    await loadMedia(exerciseId);

  } catch (error) {
    setMediaMessage(
      (error as { message?: string } | null)?.message || t('Upload failed.')
    );
  } finally {
    setUploading(false);
  }
}
async function addExternalMedia() {
  if (!selectedExerciseId || !externalUrl.trim()) {
    setMediaMessage(t('Select an exercise and enter a URL.'));
    return;
  }

  let url: URL;

  try {
    url = new URL(externalUrl.trim());

    if (url.protocol !== 'https:') {
      throw new Error('Invalid URL');
    }
  } catch {
    setMediaMessage(t('Enter a valid HTTPS URL.'));
    return;
  }

  setUploading(true);
  setMediaMessage('');

  try {
    const { error } = await supabase()
      .from('exercise_media')
      .insert({
        exercise_id: selectedExerciseId,
        kind: 'video',
        storage_path: null,
        external_url: url.href,
        sort_order: 0
      });

    if (error) {
      setMediaMessage(error.message);
      return;
    }

    setExternalUrl('');
    await loadMedia(selectedExerciseId);

  } catch {
    setMediaMessage(t('Unable to add video link.'));
  } finally {
    setUploading(false);
  }
}
async function loadMedia(exerciseId: string) {
  setMedia([]);
  setMediaMessage('');

  if (!exerciseId) return;

  const { data, error } = await supabase()
    .from('exercise_media')
    .select('*')
    .eq('exercise_id', exerciseId)
    .order('sort_order', { ascending: true });

  if (error) {
    setMediaMessage(error.message);
    return;
  }

  setMedia(data ?? []);
}
  async function loadExercises() {
    try {
      setExercises(await fetchAllExercises<Exercise>('id,name,name_pt,muscle_group,equipment,instructions'));
    } catch {
      // name_pt column may not exist yet (migration 043 not run)
      try {
        setExercises(await fetchAllExercises<Exercise>('id,name,muscle_group,equipment,instructions'));
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      }
    }
  }

  useEffect(() => {
    void loadExercises();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addExercise() {
    if (!name.trim() || saving) return;

    setSaving(true);
    setMessage('');

    try {
      const db = supabase();
      const { data: { user } } = await db.auth.getUser();

      if (!user) {
        setMessage(t('Sign in again.'));
        return;
      }

      const exerciseData = {
  name: name.trim(),
  muscle_group: group.trim(),
  equipment: equipment.trim(),
  instructions: instructions.trim()
};

const { error } = editingId
  ? await db.from('exercises')
      .update(exerciseData)
      .eq('id', editingId)
      .eq('trainer_id', user.id)
      .select('id')
      .single()
  : await db.from('exercises').insert({
      trainer_id: user.id,
      ...exerciseData
    });
      if (error) {
        setMessage(error.message);
        return;
      }

      setName('');
setGroup('');
setEquipment('');
setInstructions('');

setMessage(
  editingId
    ? t('Exercise updated successfully.')
    : t('Exercise added successfully.')
);

setEditingId(null);
await loadExercises();
    } finally {
      setSaving(false);
    }
  }

  const groups = Array.from(
    new Set(exercises.map(e => e.muscle_group).filter(Boolean))
  ).sort();

  const equipments = Array.from(
    new Set(exercises.map(e => e.equipment).filter(Boolean))
  ).sort();

  const filtered = exercises.filter(e =>
    (e.name.toLowerCase().includes(search.toLowerCase()) ||
      (e.name_pt || '').toLowerCase().includes(search.toLowerCase())) &&
    (!muscle || e.muscle_group === muscle) &&
    (!equipmentFilter || e.equipment === equipmentFilter)
  );

  return (
    <section className="card space-y-4">
      <h2 className="text-2xl font-bold">
        {t('Exercise Library')}
      </h2>

      <p className="muted">
        {t('{count} exercises available', { count: exercises.length })}
      </p>

      <BulkVideoImport onDone={() => { void loadExercises(); }} />

      <div className="grid md:grid-cols-3 gap-3">
        <input
          placeholder={t('Search exercises...')}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <select value={muscle}
          onChange={e => setMuscle(e.target.value)}>
          <option value="">{t('All muscle groups')}</option>
          {groups.map(g => (
            <option key={g} value={g || ''}>{g}</option>
          ))}
        </select>

        <select value={equipmentFilter}
          onChange={e => setEquipmentFilter(e.target.value)}>
          <option value="">{t('All equipment')}</option>
          {equipments.map(g => (
            <option key={g} value={g || ''}>{g}</option>
          ))}
        </select>
      </div>

      <div className="card space-y-3">
        <h3 className="text-xl font-bold">
          {editingId ? t('Edit exercise') : t('Add new exercise')}
        </h3>

        <input
          placeholder={t('Exercise name')}
          value={name}
          onChange={e => setName(e.target.value)}
        />

        <input
          placeholder={t('Muscle group')}
          value={group}
          onChange={e => setGroup(e.target.value)}
        />

        <input
          placeholder={t('Equipment')}
          value={equipment}
          onChange={e => setEquipment(e.target.value)}
        />

        <textarea
          placeholder={t('Execution instructions')}
          value={instructions}
          onChange={e => setInstructions(e.target.value)}
        />

        <button
  className="btn"
  onClick={addExercise}
  disabled={saving || !name.trim()}
>
  {saving
    ? t('Saving...')
    : editingId
    ? t('Save changes')
    : t('Add exercise')}
</button>

{editingId && (
  <button
    type="button"
    className="btn ms-2"
    disabled={saving}
    onClick={() => {
      setEditingId(null);
      setName('');
      setGroup('');
      setEquipment('');
      setInstructions('');
      setMessage('');
    }}
  >
    {t('Cancel')}
  </button>
)}

        {message && <p role="status">{message}</p>}
      </div>

      <p className="muted">
        {t('Showing {count} exercises', { count: filtered.length })}
      </p>
<div className="bg-slate-900 border border-yellow-600/40 rounded-xl p-5 space-y-4">

  <h2 className="text-xl font-bold text-yellow-500">
    {t('Exercise videos and images')}
  </h2>

  <p className="text-sm text-slate-400">
    {t('Add demonstration videos and images to your exercises.')}
  </p>

  <label className="block text-sm">
    {t('Select exercise')}
  </label>

  <select
    className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3"
    value={selectedExerciseId}
    disabled={uploading}
    onChange={(e) => {
      setSelectedExerciseId(e.target.value);
      setMediaFile(null);
      void loadMedia(e.target.value);
    }}
  >
    <option value="">{t('Select exercise')}</option>

    {exercises.map((exercise) => (
      <option key={exercise.id} value={exercise.id}>
        {exercise.name}
      </option>
    ))}
  </select>

  <div className="border border-dashed border-slate-600 rounded-xl p-4 space-y-3">

    <h3 className="font-semibold">
      {t('Upload video or image')}
    </h3>

    <input
      key={selectedExerciseId + (mediaFile ? '-selected' : '-empty')}
      type="file"
      accept="video/mp4,video/quicktime,image/jpeg,image/png,image/webp"
      disabled={uploading || !selectedExerciseId}
      onChange={(e) =>
        setMediaFile(e.target.files?.[0] ?? null)
      }
      className="w-full text-sm"
    />

    <p className="text-xs text-slate-400">
      {t('Maximum file size: 50 MB')}
    </p>

    {mediaFile && (
      <p className="text-sm">{mediaFile.name}</p>
    )}

    <button
      type="button"
      className="btn"
      disabled={uploading || !selectedExerciseId || !mediaFile}
      onClick={uploadMedia}
    >
      {uploading ? t('Uploading...') : t('Upload')}
    </button>

  </div>

  <div className="space-y-3">

    <h3 className="font-semibold">
      {t('External video link')}
    </h3>

    <input
      type="url"
      placeholder="https://youtube.com/..."
      value={externalUrl}
      disabled={uploading}
      onChange={(e) => setExternalUrl(e.target.value)}
      className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3"
    />

    <button
      type="button"
      className="btn"
      disabled={uploading || !selectedExerciseId || !externalUrl.trim()}
      onClick={addExternalMedia}
    >
      {t('Add video link')}
    </button>

  </div>

  {mediaMessage && (
    <p className="text-sm text-yellow-400">
      {mediaMessage}
    </p>
  )}

 <div className="space-y-4">
  <p className="text-sm text-slate-400">
    {t('Attached media: {count}', { count: media.length })}
  </p>

  {media.map((item) => {
    let youtubeId = '';

    if (item.external_url) {
      try {
        const url = new URL(item.external_url);

        if (url.hostname === 'youtu.be') {
          youtubeId = url.pathname.split('/')[1];
        } else if (
          ['youtube.com', 'www.youtube.com',
          'm.youtube.com'].includes(url.hostname)
        ) {
          youtubeId =
            url.searchParams.get('v') ||
            url.pathname.match(
              /\/(?:shorts|embed)\/([^/]+)/
            )?.[1] || '';
        }
      } catch {
        youtubeId = '';
      }
    }

    return (
      <div
        key={item.id}
        className="rounded-xl border border-slate-700 p-3 space-y-3"
      >
        <p className="text-sm font-semibold text-yellow-400">
          {t('Exercise demonstration')}
        </p>

        {/^[a-zA-Z0-9_-]{11}$/.test(youtubeId) && (
          <iframe
            className="w-full aspect-video rounded-lg"
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
            title={t('Exercise demonstration')}
            allow="encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        )}

        {item.external_url &&
          /^https?:\/\//i.test(item.external_url) && (
          <a
            href={item.external_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-teal-400"
          >
            {t('Open video')}
          </a>
        )}
        {item.external_url && (
  <button
    type="button"
    className="rounded-lg border border-red-500 px-3 py-2 text-sm text-red-400"
    onClick={async () => {
      if (!window.confirm(t('Delete this video?'))) return;

      const { error } = await supabase()
        .from('exercise_media')
        .delete()
        .eq('id', item.id);

      if (error) {
        setMediaMessage(error.message);
        return;
      }

      await loadMedia(selectedExerciseId);
    }}
  >
    {t('Delete')}
  </button>
)}
      </div>
    );
  })}
</div>
</div>
      <div className="grid md:grid-cols-2 gap-3">
        {filtered.map(e => (
          <div key={e.id}
            className="bg-slate-800 rounded-xl p-4 space-y-2">
            <h3 className="font-bold">{e.name}</h3>
            {e.name_pt && e.name_pt !== e.name && <p className="text-sm muted -mt-2">{e.name_pt}</p>}
            <p className="text-sm muted">
              {[e.muscle_group, e.equipment].filter(Boolean).join(' | ')}
            </p>
            <p className="text-sm">{e.instructions}</p>
            <ExerciseMediaView exerciseId={e.id} />
            <button
  type="button"
  className="btn"
  disabled={saving}
  onClick={() => {
    startEditing(e);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }}
>
  {t('Edit')}
</button>
<button
  type="button"
  className="rounded-lg border border-red-500 px-4 py-2 text-red-400 ms-2"
  disabled={saving}
  onClick={() => deleteExercise(e)}
>
  {t('Delete')}
</button>
          </div>
        ))}
      </div>
    </section>
  );
}