'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

type Media = {
  id: string;
  kind: string;
  storage_path: string | null;
  external_url: string | null;
  url?: string;
};

function youtubeEmbed(url: string) {
  try {
    const parsed = new URL(url);
    let id = '';

    if (parsed.hostname === 'youtu.be') {
      id = parsed.pathname.split('/')[1];
    } else if (
      ['youtube.com', 'www.youtube.com', 'm.youtube.com']
        .includes(parsed.hostname)
    ) {
      id = parsed.searchParams.get('v') ||
        parsed.pathname.split('/')[2] || '';
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(id)
      ? `https://www.youtube-nocookie.com/embed/${id}`
      : null;
  } catch {
    return null;
  }
}

export default function ExerciseMedia({
  exerciseId
}: {
  exerciseId: string;
}) {
  const [media, setMedia] = useState<Media[]>([]);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;

    setMedia([]);
    setMessage('');
    setOpen(false);

    async function load() {
      const db = supabase();

      const { data, error } = await db
        .from('exercise_media')
        .select('*')
        .eq('exercise_id', exerciseId)
        .order('sort_order');

      if (!active) return;

      if (error) {
        setMessage(error.message);
        return;
      }

      const results = await Promise.all(
        (data ?? []).map(async (item: Media) => {
          if (item.storage_path) {
            const { data: signed } = await db.storage
              .from('exercise-media')
              .createSignedUrl(item.storage_path, 3600);

            return {
              ...item,
              url: signed?.signedUrl
            };
          }

          return item;
        })
      );

      if (active) setMedia(results);
    }

    if (exerciseId) void load();

    return () => {
      active = false;
    };
  }, [exerciseId]);

  if (message) {
    return <p className="text-xs text-red-400">{message}</p>;
  }

  if (!media.length) return null;

  return (
    <div className="mt-3 space-y-3">
      <button
        type="button"
        className="btn2 text-sm"
        onClick={() => setOpen(!open)}
      >
        {open ? 'Hide Demonstration' : 'Watch Demonstration'}
      </button>

      {open && media.map(item => {
        const embed = item.external_url
          ? youtubeEmbed(item.external_url)
          : null;

        return (
          <div key={item.id} className="space-y-2">
            {embed ? (
              <iframe
                src={embed}
                title="Exercise demonstration"
                className="w-full aspect-video rounded-xl"
                allowFullScreen
                loading="lazy"
              />
            ) : item.url ? (
              item.kind === 'image' ? (
                <img
                  src={item.url}
                  alt="Exercise demonstration"
                  className="w-full rounded-xl"
                />
              ) : (
                <video
                  src={item.url}
                  controls
                  playsInline
                  className="w-full rounded-xl"
                />
              )
            ) : item.external_url &&
              /^https?:\/\//i.test(item.external_url) ? (
              <a
                href={item.external_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-teal-400 text-sm"
              >
                Open Video
              </a>
            ) : (
              <p className="text-xs text-slate-400">
                Media unavailable
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}