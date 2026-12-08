'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';

type Exercise = {
  id: string;
  name: string;
};

type SetLog = {
  id: string;
  exercise_id: string;
  weight_kg: number;
  reps: number;
  set_number: number | null;
};

type Session = {
  id: string;
  name: string | null;
  started_at: string;
  completed_at: string;
  set_logs: SetLog[];
};

type Period = '7' | '30' | '90' | 'all';

function volume(sets: SetLog[]) {
  return sets.reduce(
    (total, s) => total + Number(s.weight_kg) * Number(s.reps),
    0
  );
}

function duration(session: Session) {
  return Math.max(
    0,
    (new Date(session.completed_at).getTime() -
      new Date(session.started_at).getTime()) / 1000
  );
}

function formatDuration(seconds: number) {
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remaining = total % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m ${remaining}s`;
}

function formatNumber(value: number) {
  return value.toLocaleString('en-US', {
    maximumFractionDigits: 1,
  });
}

function dateLabel(value: string, locale: string) {
  return new Date(value).toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function dayKey(value: string) {
  const d = new Date(value);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

function StatCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="bg-slate-800 rounded-xl p-4">
      <p className="text-sm text-slate-400">
        {label}
      </p>

      <p className="text-2xl font-bold text-teal-400 mt-1">
        {value}
      </p>
    </div>
  );
}

export default function ProgressAnalytics({
  clientId,
  exercises,
}: {
  clientId: string;
  exercises: Exercise[];
}) {
  const { t, locale } = useT();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selected, setSelected] = useState('');
  const [period, setPeriod] = useState<Period>('all');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [expanded, setExpanded] = useState<string[]>([]);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;

    setSessions([]);
    setSelected('');
    setExpanded([]);
    setMessage('');
    setLoading(true);

    async function loadProgress() {
      if (!clientId) {
        setLoading(false);
        return;
      }

      try {
        const results: Session[] = [];
        const pageSize = 100;

        for (let offset = 0; ; offset += pageSize) {
          const { data, error } = await supabase()
            .from('workout_sessions')
            .select(`
              id,
              name,
              started_at,
              completed_at,
              set_logs (
                id,
                exercise_id,
                weight_kg,
                reps,
                set_number
              )
            `)
            .eq('client_id', clientId)
            .not('completed_at', 'is', null)
            .order('started_at', { ascending: true })
            .order('id', { ascending: true })
            .range(offset, offset + pageSize - 1);

          if (!active) return;

          if (error) throw error;

          const page = ((data || []) as unknown as Session[]).map(s => ({
            ...s,
            set_logs: (s.set_logs || []).slice().sort((a, b) =>
              (a.set_number ?? Infinity) - (b.set_number ?? Infinity)
            ),
          }));

          results.push(...page);

          if (page.length < pageSize) break;
        }

        if (!active) return;

        setSessions(results);

        const firstExercise = results
          .flatMap(s => s.set_logs || [])[0];

        setSelected(firstExercise?.exercise_id || '');
      } catch (error) {
        if (active) {
          setMessage(
            (error as { message?: string } | null)?.message || t('Unable to load analytics.')
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProgress();

    return () => {
      active = false;
    };
  }, [clientId, refresh]);

  const cutoff = new Date();

  if (period !== 'all') {
    cutoff.setDate(
      cutoff.getDate() - Number(period) + 1
    );
    cutoff.setHours(0, 0, 0, 0);
  }

  const filtered = sessions.filter(s =>
    period === 'all' ||
    new Date(s.started_at) >= cutoff
  );

  const allSets = filtered.flatMap(
    s => s.set_logs || []
  );

  const totalWorkouts = filtered.length;
  const totalSets = allSets.length;
  const totalVolume = volume(allSets);

  const totalReps = allSets.reduce(
    (sum, s) => sum + Number(s.reps),
    0
  );

  const averageDuration = totalWorkouts
    ? filtered.reduce(
        (sum, s) => sum + duration(s),
        0
      ) / totalWorkouts
    : 0;

  const exerciseName = (id: string) =>
    exercises.find(e => e.id === id)?.name ||
    t('Exercise');

  const availableIds = Array.from(
    new Set(allSets.map(s => s.exercise_id))
  );

  const available = availableIds.map(id => ({
    id,
    name: exerciseName(id),
  }));

  const selectedId = availableIds.includes(selected)
    ? selected
    : availableIds[0] || '';

  const history = filtered.flatMap(session =>
    (session.set_logs || [])
      .filter(s => s.exercise_id === selectedId)
      .map(s => ({
        ...s,
        date: session.started_at,
      }))
  );

  const dailyWeights = new Map<string, number>();

  history.forEach(row => {
    const day = dayKey(row.date);

    dailyWeights.set(
      day,
      Math.max(
        dailyWeights.get(day) || 0,
        Number(row.weight_kg)
      )
    );
  });

  const points = Array.from(
    dailyWeights.entries()
  ).sort((a, b) => a[0].localeCompare(b[0]));

  const initial = points[0]?.[1] || 0;

  const current =
    points[points.length - 1]?.[1] || 0;

  const record = sessions.reduce(
    (best, session) =>
      (session.set_logs || []).reduce(
        (max, s) =>
          s.exercise_id === selectedId
            ? Math.max(max, Number(s.weight_kg))
            : max,
        best
      ),
    0
  );

  const growth = initial > 0
    ? ((current - initial) / initial) * 100
    : null;

  const maxWeight = Math.max(
    1,
    ...points.map(p => p[1])
  );

  const chartPoints = points.map(
    ([date, weight], index) => ({
      date,
      weight,
      x: points.length === 1
        ? 300
        : 50 + index * 500 / (points.length - 1),
      y: 170 - weight / maxWeight * 140,
    })
  );

  const dailyVolume = new Map<string, number>();

  filtered.forEach(session => {
    const day = dayKey(session.started_at);

    dailyVolume.set(
      day,
      (dailyVolume.get(day) || 0) +
        volume(session.set_logs || [])
    );
  });

  const volumePoints = Array.from(
    dailyVolume.entries()
  ).sort((a, b) => a[0].localeCompare(b[0]));

  const maxVolume = Math.max(
    1,
    ...volumePoints.map(p => p[1])
  );

  const weeklyActivity = Array.from(
    { length: 7 },
    (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));

      const key = dayKey(date.toISOString());

      return {
        key,
        label: date.toLocaleDateString(locale, {
          weekday: 'short',
        }),
        count: sessions.filter(
          s => dayKey(s.started_at) === key
        ).length,
      };
    }
  );

  const weeklyTotal = weeklyActivity.reduce(
    (sum, day) => sum + day.count,
    0
  );

  const records = new Map<string, number>();

  sessions.forEach(session => {
    (session.set_logs || []).forEach(s => {
      records.set(
        s.exercise_id,
        Math.max(
          records.get(s.exercise_id) || 0,
          Number(s.weight_kg)
        )
      );
    });
  });

  const personalRecords = Array.from(
    records.entries()
  ).sort((a, b) =>
    exerciseName(a[0]).localeCompare(
      exerciseName(b[0])
    )
  );

  function toggleSession(id: string) {
    setExpanded(previous =>
      previous.includes(id)
        ? previous.filter(item => item !== id)
        : [...previous, id]
    );
  }

  return (
    <section className="card space-y-6">

      <div className="flex justify-between items-center gap-3">

        <div>
          <p className="text-xs text-teal-400 font-semibold">
            HC PERFORMANCE
          </p>

          <h2 className="text-2xl font-bold">
            {t("Performance Analytics")}
          </h2>

          <p className="text-sm text-slate-400">
            {t("Track your training and progress.")}
          </p>
        </div>

        <button
          type="button"
          className="btn"
          disabled={loading}
          onClick={() => setRefresh(n => n + 1)}
        >
          {t("Refresh")}
        </button>

      </div>

      {!clientId && <p>{t('Select a client.')}</p>}

      {loading && <p>{t('Loading...')}</p>}

      {message && (
        <p className="text-yellow-400">
          {message}
        </p>
      )}

      {!loading && !message && clientId && (
        <>

          {/* PERIOD FILTER */}

          <div className="grid grid-cols-4 gap-2">

            {([
              ['7', t('7 Days')],
              ['30', t('30 Days')],
              ['90', t('90 Days')],
              ['all', t('All Time')],
            ] as [Period, string][]).map(
              ([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPeriod(value)}
                  className={`rounded-lg p-2 text-sm font-semibold ${
                    period === value
                      ? 'bg-teal-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              )
            )}

          </div>

          {/* PERFORMANCE OVERVIEW */}

          <h3 className="text-lg font-bold">
            {t("Performance Overview")}
          </h3>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">

            <StatCard
              label={t('Total Workouts')}
              value={String(totalWorkouts)}
            />

            <StatCard
              label={t('Training Volume')}
              value={`${formatNumber(totalVolume)} kg`}
            />

            <StatCard
              label={t('Total Sets')}
              value={String(totalSets)}
            />

            <StatCard
              label={t('Total Reps')}
              value={String(totalReps)}
            />

            <StatCard
              label={t('Avg. Duration')}
              value={formatDuration(averageDuration)}
            />

            <StatCard
              label={t('Exercises Trained')}
              value={String(available.length)}
            />

          </div>

          {filtered.length === 0 && (
            <p className="text-slate-400">
              {t("No completed workouts in this period.")}
            </p>
          )}

          {/* WEEKLY ACTIVITY */}

          <div className="bg-slate-800 rounded-xl p-4">

            <h3 className="font-bold">
              {t("Weekly Activity")}
            </h3>

            <p className="text-sm text-slate-400 mb-4">
              {weeklyTotal} workouts in the last 7 days
            </p>

            <div className="grid grid-cols-7 gap-2">

              {weeklyActivity.map(day => (
                <div
                  key={day.key}
                  className="text-center"
                >
                  <div
                    className={`rounded-lg py-4 font-bold ${
                      day.count > 0
                        ? 'bg-teal-400 text-slate-950'
                        : 'bg-slate-700 text-slate-400'
                    }`}
                  >
                    {day.count}
                  </div>

                  <p className="text-xs mt-2 text-slate-400">
                    {day.label}
                  </p>
                </div>
              ))}

            </div>

          </div>

          {/* TRAINING VOLUME */}

          {volumePoints.length > 0 && (
            <div className="bg-slate-800 rounded-xl p-4 space-y-4">

              <h3 className="font-bold">
                {t("Training Volume")}
              </h3>

              {volumePoints.map(([date, amount]) => (
                <div key={date}>

                  <div className="flex justify-between text-sm mb-2">
                    <span>{date}</span>
                    <span>{formatNumber(amount)} kg</span>
                  </div>

                  <div className="bg-slate-700 rounded-full h-3">

                    <div
                      className="bg-teal-400 rounded-full h-3"
                      style={{
                        width: `${amount / maxVolume * 100}%`,
                      }}
                    />

                  </div>

                </div>
              ))}

            </div>
          )}

          {/* STRENGTH PROGRESS */}

          <h3 className="text-lg font-bold">
            {t("Strength Progress")}
          </h3>

          <select
            value={selectedId}
            onChange={e => setSelected(e.target.value)}
            className="w-full"
          >
            <option value="">
              {t("Select exercise")}
            </option>

            {available.map(e => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}

          </select>

          {points.length > 0 && (
            <>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">

                <StatCard
                  label={t('Starting Weight')}
                  value={`${formatNumber(initial)} kg`}
                />

                <StatCard
                  label={t('Current Weight')}
                  value={`${formatNumber(current)} kg`}
                />

                <StatCard
                  label={t('All-Time Record')}
                  value={`${formatNumber(record)} kg`}
                />

                <div className="bg-slate-800 rounded-xl p-4">

                  <p className="text-sm text-slate-400">
                    {t("Progress")}
                  </p>

                  <p className={`text-2xl font-bold ${
                    growth !== null && growth < 0
                      ? 'text-red-400'
                      : 'text-teal-400'
                  }`}>
                    {growth === null
                      ? 'N/A'
                      : `${growth > 0 ? '+' : ''}${growth.toFixed(1)}%`}
                  </p>

                </div>

              </div>

              {/* LINE CHART */}

              <div className="bg-slate-800 rounded-xl p-4">

                <h3 className="font-bold mb-4">
                  {t("Weight Progression")}
                </h3>

                <svg
                  viewBox="0 0 600 215"
                  className="w-full"
                  role="img"
                  aria-label={t('Weight Progression')}
                >

                  {[0, 1, 2, 3, 4].map(i => {
                    const y = 30 + i * 35;

                    return (
                      <g key={i}>

                        <line
                          x1="50"
                          y1={y}
                          x2="550"
                          y2={y}
                          className="stroke-slate-600"
                          strokeDasharray="4 4"
                        />

                        <text
                          x="40"
                          y={y + 4}
                          className="fill-slate-400"
                          fontSize="11"
                          textAnchor="end"
                        >
                          {formatNumber(
                            maxWeight * (1 - i / 4)
                          )}
                        </text>

                      </g>
                    );
                  })}

                  <polyline
                    points={chartPoints.map(
                      p => `${p.x},${p.y}`
                    ).join(' ')}
                    fill="none"
                    stroke="#d4a84f"
                    strokeWidth="3"
                    strokeLinejoin="round"
                  />

                  {chartPoints.map((point, index) => (
                    <g key={point.date}>

                      <circle
                        cx={point.x}
                        cy={point.y}
                        r="5"
                        fill="#d4a84f"
                      >
                        <title>
                          {point.date}: {point.weight} kg
                        </title>
                      </circle>

                      {(chartPoints.length <= 6 ||
                        index === 0 ||
                        index === chartPoints.length - 1) && (
                        <>

                          <text
                            x={point.x}
                            y={point.y - 12}
                            className="fill-slate-200"
                            fontSize="12"
                            textAnchor="middle"
                          >
                            {point.weight} kg
                          </text>

                          <text
                            x={point.x}
                            y="195"
                            className="fill-slate-400"
                            fontSize="11"
                            textAnchor="middle"
                          >
                            {point.date.slice(5)}
                          </text>

                        </>
                      )}

                    </g>
                  ))}

                </svg>

                <p className="text-xs text-slate-400">
                  {t('Highest recorded weight per day. Repetitions may vary.')}
                </p>

              </div>

              {/* EXERCISE HISTORY */}

              <details className="bg-slate-800 rounded-xl p-4">

                <summary className="font-semibold cursor-pointer">
                  Exercise History ({history.length} sets)
                </summary>

                <div className="space-y-2 mt-4">

                  {history.slice().reverse().map(row => (
                    <div
                      key={row.id}
                      className="bg-slate-700 rounded-lg p-3 flex justify-between gap-2 text-sm"
                    >
                      <span>{dateLabel(row.date, locale)}</span>

                      <span>
                        {row.weight_kg} kg × {row.reps} reps
                      </span>
                    </div>
                  ))}

                </div>

              </details>

            </>
          )}

          {/* PERSONAL RECORDS */}

          {personalRecords.length > 0 && (
            <div className="bg-slate-800 rounded-xl p-4 space-y-3">

              <h3 className="font-bold">
                {t("Personal Records")}
              </h3>

              <p className="text-xs text-slate-400">
                {t("All-time highest recorded weights")}
              </p>

              {personalRecords.map(([id, weight]) => (
                <div
                  key={id}
                  className="flex justify-between items-center bg-slate-700 rounded-lg p-3"
                >

                  <span>{exerciseName(id)}</span>

                  <span className="font-bold text-yellow-400">
                    {formatNumber(weight)} kg
                  </span>

                </div>
              ))}

            </div>
          )}

          {/* WORKOUT HISTORY */}

          <h3 className="text-lg font-bold">
            {t("Workout History")}
          </h3>

          {filtered.slice().reverse().map(session => {

            const sets = session.set_logs || [];

            const isExpanded =
              expanded.includes(session.id);

            return (
              <div
                key={session.id}
                className="bg-slate-800 rounded-xl p-4"
              >

                <button
                  type="button"
                  onClick={() => toggleSession(session.id)}
                  className="w-full text-start"
                  aria-expanded={isExpanded}
                >

                  <div className="flex justify-between gap-3">

                    <div>

                      <p className="font-bold">
                        {session.name || t('Workout Session')}
                      </p>

                      <p className="text-sm text-slate-400">
                        {dateLabel(session.started_at, locale)}
                      </p>

                    </div>

                    <span className="text-green-400 text-sm">
                      ✓ Completed
                    </span>

                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-4 text-center">

                    <div>
                      <p className="text-xs text-slate-400">
                        {t("Sets")}
                      </p>
                      <p className="font-bold">
                        {sets.length}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">
                        {t("Volume")}
                      </p>
                      <p className="font-bold">
                        {formatNumber(volume(sets))} kg
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">
                        {t("Duration")}
                      </p>
                      <p className="font-bold">
                        {formatDuration(duration(session))}
                      </p>
                    </div>

                  </div>

                  <p className="text-center text-teal-400 text-xs mt-4">
                    {isExpanded
                      ? `${t('Hide workout details')} ▲`
                      : `${t('View workout details')} ▼`}
                  </p>

                </button>

                {isExpanded && (
                  <div className="mt-4 space-y-2">

                    {Array.from(
                      new Set(sets.map(s => s.exercise_id))
                    ).map(id => (
                      <div
                        key={id}
                        className="bg-slate-700 rounded-lg p-3"
                      >

                        <p className="font-semibold mb-2">
                          {exerciseName(id)}
                        </p>

                        {sets.filter(
                          s => s.exercise_id === id
                        ).map(s => (
                          <div
                            key={s.id}
                            className="flex justify-between text-sm py-1"
                          >
                            <span>{s.set_number === null ? t('Recorded set') : t('Set {n}', { n: s.set_number })}</span>

                            <span>
                              {s.weight_kg} kg × {s.reps} reps
                            </span>
                          </div>
                        ))}

                      </div>
                    ))}

                  </div>
                )}

              </div>
            );
          })}

        </>
      )}

    </section>
  );
}