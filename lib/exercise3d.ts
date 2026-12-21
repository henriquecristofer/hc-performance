'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

/**
 * HC Performance 3D illustrations: one picture per exercise, male and female.
 * Files live in public/exercises/3d/{male|female}/hc-NNN.webp (640x640, transparent).
 * Matched to app exercises by English name (spaces, hyphens and accents ignored),
 * plus aliases for app names that differ from the illustration set.
 */
export type Figure = 'male' | 'female';

const INDEX: [string, number][] = [
    ["Leg Extension", 1],
    ["Seated Leg Curl", 2],
    ["Lying Leg Curl", 3],
    ["45° Leg Press", 4],
    ["Hack Squat", 5],
    ["Pendulum Squat", 6],
    ["Smith Machine Squat", 7],
    ["Smith Romanian Deadlift", 8],
    ["Smith Hip Thrust", 9],
    ["Smith Standing Calf Raise", 10],
    ["Seated Calf Raise", 11],
    ["Hip Abduction Machine", 12],
    ["Hip Adduction Machine", 13],
    ["Machine Chest Press", 14],
    ["Machine Shoulder Press", 15],
    ["Pec Deck Fly", 16],
    ["Reverse Pec Deck", 17],
    ["Lat Pulldown", 18],
    ["Seated Cable Row", 19],
    ["Machine Biceps Curl", 20],
    ["Machine Triceps Extension", 21],
    ["Machine Ab Crunch", 22],
    ["Back Extension", 23],
    ["Assisted Pull-up", 24],
    ["Assisted Dip", 25],
    ["Cable Chest Fly", 26],
    ["Cable Low-to-High Fly", 27],
    ["Cable Biceps Curl", 28],
    ["Cable Triceps Pushdown", 29],
    ["Overhead Cable Triceps Extension", 30],
    ["Cable Face Pull", 31],
    ["Cable Lateral Raise", 32],
    ["Cable Front Raise", 33],
    ["Straight-Arm Pulldown", 34],
    ["Cable Woodchop", 35],
    ["Cable Lift", 36],
    ["Cable Glute Kickback", 37],
    ["Cable Hip Abduction", 38],
    ["Cable Hip Adduction", 39],
    ["Cable Hip Flexion", 40],
    ["Barbell Back Squat", 41],
    ["Barbell Front Squat", 42],
    ["Zercher Squat", 43],
    ["Goblet Squat", 44],
    ["Dumbbell Squat", 45],
    ["Barbell Deadlift", 46],
    ["Barbell Romanian Deadlift", 47],
    ["Dumbbell Romanian Deadlift", 48],
    ["Single-Leg Dumbbell RDL", 49],
    ["Trap Bar Deadlift", 50],
    ["Barbell Good Morning", 51],
    ["Dumbbell Walking Lunge", 52],
    ["Dumbbell Reverse Lunge", 53],
    ["Barbell Split Squat", 54],
    ["Bulgarian Split Squat", 55],
    ["Dumbbell Lateral Lunge", 56],
    ["Kettlebell Cossack Squat", 57],
    ["Dumbbell Step-up", 58],
    ["Barbell Hip Thrust", 59],
    ["Dumbbell Glute Bridge", 60],
    ["Dumbbell Standing Calf Raise", 61],
    ["Barbell Bench Press", 62],
    ["Dumbbell Bench Press", 63],
    ["Incline Barbell Bench Press", 64],
    ["Incline Dumbbell Bench Press", 65],
    ["Decline Barbell Bench Press", 66],
    ["Decline Dumbbell Bench Press", 67],
    ["Dumbbell Fly", 68],
    ["Dumbbell Pullover", 69],
    ["Standing Barbell Overhead Press", 70],
    ["Standing Dumbbell Shoulder Press", 71],
    ["Seated Dumbbell Shoulder Press", 72],
    ["Single-Arm Dumbbell Shoulder Press", 73],
    ["Dumbbell Lateral Raise", 74],
    ["Dumbbell Front Raise", 75],
    ["Bent-Over Dumbbell Reverse Fly", 76],
    ["Barbell Bent-Over Row", 77],
    ["Dumbbell Bent-Over Row", 78],
    ["One-Arm Dumbbell Row", 79],
    ["Wide-Grip Barbell Row", 80],
    ["Dumbbell Shrug", 81],
    ["Barbell Shrug", 82],
    ["Barbell Biceps Curl", 83],
    ["Dumbbell Biceps Curl", 84],
    ["Single-Arm Dumbbell Curl", 85],
    ["EZ-Bar Preacher Curl", 86],
    ["Seated Dumbbell Curl", 87],
    ["Dumbbell Hammer Curl", 88],
    ["EZ-Bar Skull Crusher", 89],
    ["Overhead Dumbbell Triceps Extension", 90],
    ["Dumbbell Triceps Kickback", 91],
    ["Dumbbell Farmer Carry", 92],
    ["Kettlebell Suitcase Carry", 93],
    ["Dumbbell Overhead Carry", 94],
    ["Kettlebell Front Rack Carry", 95],
    ["Landmine Press", 96],
    ["Landmine Squat", 97],
    ["Landmine Rotation", 98],
    ["Running", 99],
    ["SkiErg", 100],
    ["Sled Push", 101],
    ["Sled Pull", 102],
    ["Burpee Broad Jump", 103],
    ["RowErg", 104],
    ["Kettlebell Farmers Carry", 105],
    ["Sandbag Walking Lunge", 106],
    ["Wall Ball", 107],
    ["Kettlebell Swing", 108],
    ["Air Bike", 109],
    ["Stationary Bike", 110],
    ["Spin Bike", 111],
    ["Treadmill Run", 112],
    ["Treadmill Walk", 113],
    ["Elliptical Trainer", 114],
    ["Stair Climber", 115],
    ["Jump Rope", 116],
    ["Double Unders", 117],
    ["Battle Rope Double Waves", 118],
    ["Battle Rope Alternating Waves", 119],
    ["Battle Rope Slams", 120],
    ["Medicine Ball Slam", 121],
    ["Medicine Ball Chest Throw", 122],
    ["Medicine Ball Rotational Throw", 123],
    ["Dumbbell Thruster", 124],
    ["Barbell Thruster", 125],
    ["Kettlebell Thruster", 126],
    ["Barbell Push Press", 127],
    ["Barbell Split Jerk", 128],
    ["Barbell Power Clean", 129],
    ["Barbell Hang Clean", 130],
    ["Barbell Power Snatch", 131],
    ["Barbell Squat Snatch", 132],
    ["Dumbbell Snatch", 133],
    ["Kettlebell Clean", 134],
    ["Kettlebell Snatch", 135],
    ["Box Jump", 136],
    ["Box Step-over", 137],
    ["Burpee", 138],
    ["Broad Jump", 139],
    ["Squat Jump", 140],
    ["Lateral Skater Jump", 141],
    ["High Knees", 142],
    ["Butt Kicks", 143],
    ["Jumping Jacks", 144],
    ["Bear Crawl", 145],
    ["Crab Walk", 146],
    ["Air Squat", 147],
    ["Bodyweight Reverse Lunge", 148],
    ["Walking Lunge", 149],
    ["Lateral Lunge", 150],
    ["Cossack Squat", 151],
    ["Wall Sit", 152],
    ["Bodyweight Step-up", 153],
    ["Bodyweight Calf Raise", 154],
    ["Push-up", 155],
    ["Knee Push-up", 156],
    ["Pull-up", 157],
    ["Parallel Bar Dip", 158],
    ["Bench Dip", 159],
    ["Forearm Plank", 160],
    ["High Plank", 161],
    ["Side Plank", 162],
    ["Side Plank Hip Dip", 163],
    ["Modified Side Plank", 164],
    ["Plank Shoulder Tap", 165],
    ["Plank Leg Lift", 166],
    ["Plank Reach", 167],
    ["Plank Jack", 168],
    ["Mountain Climber", 169],
    ["Glute Bridge", 170],
    ["Single-Leg Glute Bridge", 171],
    ["Crunch", 172],
    ["Sit-up", 173],
    ["Heel Touch", 174],
    ["V-up", 175],
    ["Hollow Hold", 176],
    ["Lying Leg Raise", 177],
    ["Flutter Kick", 178],
    ["Bicycle Crunch", 179],
    ["Russian Twist", 180],
    ["Weighted Russian Twist", 181],
    ["Dead Bug", 182],
    ["Bird Dog", 183],
    ["Ab Wheel Rollout", 184],
    ["Hanging Knee Raise", 185],
    ["Hanging Leg Raise", 186],
    ["Superman", 187],
    ["Donkey Kick", 188],
    ["Fire Hydrant", 189],
    ["Clamshell", 190],
    ["Side-Lying Leg Raise", 191],
    ["TRX Row", 192],
    ["Resistance Band Curl", 193],
    ["Resistance Band Shoulder Press", 194],
    ["Resistance Band Lateral Raise", 195],
    ["Mini-Band Lateral Walk", 196],
    ["Mini-Band Clamshell", 197],
    ["Incline Push-up", 198],
    ["Decline Push-up", 199],
    ["Pike Push-up", 200],
    ["Cat-Cow", 201],
    ["Child's Pose", 202],
    ["Downward Dog", 203],
    ["Cobra Stretch", 204],
    ["90/90 Hip Switch", 205],
    ["Butterfly Stretch", 206],
    ["Pigeon Stretch", 207],
    ["Half-Kneeling Hip Flexor Stretch", 208],
    ["World's Greatest Stretch", 209],
    ["Seated Hamstring Stretch", 210],
    ["Standing Hamstring Stretch", 211],
    ["Standing Quadriceps Stretch", 212],
    ["Calf Wall Stretch", 213],
    ["Ankle Dorsiflexion Mobility", 214],
    ["Thoracic Rotation", 215],
    ["Open Book Rotation", 216],
    ["Cross-Body Shoulder Stretch", 217],
    ["Overhead Triceps Stretch", 218],
    ["Standing Side Bend", 219],
    ["Wall Slides", 220],
    ["Neck Lateral Flexion", 221],
    ["Supine Figure Four Stretch", 222],
    ["Lat Stretch", 223],
    ["Dead Hang", 224],];

/** App exercise name -> illustration number, for names that differ from the set above. */
const ALIASES: [string, number][] = [
    ['Back Squat', 41], ['Front Squat', 42], ['Deadlift', 46], ['Romanian Deadlift', 47],
    ['Single-Leg Romanian Deadlift', 49], ['Good Morning', 51], ['Split Squat', 54],
    ['Dumbbell Hip Thrust', 59], ['Hip Thrust Machine', 9], ['Dumbbell Calf Raise', 61], ['Standing Calf Raise', 10],
    ['Leg Press', 4], ['Pec Deck', 16], ['Rear Delt Fly', 76], ['Face Pull', 31],
    ['Incline Dumbbell Press', 65], ['Overhead Press', 70], ['Barbell Row', 77], ['Seated Machine Row', 19],
    ['Rope Straight-Arm Pulldown', 34], ['Barbell Curl', 83], ['EZ-Bar Curl', 83], ['Dumbbell Curl', 84],
    ['Cable Curl', 28], ['Hammer Curl', 88], ['Concentration Curl', 85], ['Dumbbell Preacher Curl', 86],
    ['Dumbbell Skull Crusher', 89], ['Triceps Rope Pushdown', 29], ['Triceps Bar Pushdown', 29],
    ['Farmer\'s Carry', 92], ['Thruster', 125], ['Split Jerk', 128], ['Power Clean', 129], ['Hang Clean', 130],
    ['Power Snatch', 131], ['Squat Snatch', 132], ['Box Jump Over', 137], ['Box Step Over', 137], ['Box Step-Up', 153],
    ['Double Under', 117], ['Jumping Jack', 144], ['Bodyweight Squat', 147], ['Reverse Lunge', 148],
    ['Jump Squat', 140], ['Skater Jump', 141], ['Step-Back Burpee', 138], ['Burpee Over Bar', 138], ['Burpee Over Line', 138],
    ['Rowing Machine', 104], ['Row', 104], ['Run', 99], ['Easy Run', 99], ['Long Run', 99], ['Tempo Run', 99],
    ['Run Intervals', 99], ['Warm-up Jog', 99], ['Cool-down Jog', 99], ['Treadmill Intervals', 112],
    ['Treadmill Incline Walk', 113], ['Incline Treadmill Walk', 113], ['Exercise Bike', 110], ['Assault Bike Sprint', 109],
    ['Plank', 160], ['Hollow Rock', 176], ['Toes to Bar', 186], ['Strict Toes to Bar', 186],
    ['Strict Pull-Up', 157], ['Weighted Strict Pull-Up', 157], ['Box Dip', 159], ['Inverted Row', 192], ['Ring Row', 192],
    ['Lateral Band Walk', 196], ['Sandbag Lunge', 106], ['Side-Lying Open Book', 216],
    ['Kneeling Wall Thoracic Rotation', 215], ['Knee-to-Wall Ankle Mobility', 214]
];

export function normName(name: string) {
    return name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
}

const MAP = new Map<string, number>([...INDEX, ...ALIASES].map(([n, id]) => [normName(n), id]));

/** Path of the 3D illustration for this exercise name, or null when the set has none. */
export function illustrationFor(name: string | null | undefined, figure: Figure): string | null {
    if (!name) return null;
    const id = MAP.get(normName(name));
    return id ? `/exercises/3d/${figure}/hc-${String(id).padStart(3, '0')}.webp` : null;
}

// ---- Male / female choice. Saved per client on this device; starts from the client's assessments. ----
const EVENT = 'hc-figure-change';
const keyFor = (clientId?: string | null) => `hc-figure:${clientId || 'default'}`;
const asked = new Map<string, Promise<Figure | null>>();

function stored(clientId?: string | null): Figure | null {
    try {
        const v = localStorage.getItem(keyFor(clientId));
        return v === 'male' || v === 'female' ? v : null;
    } catch { return null; }
}

export function setFigure(figure: Figure, clientId?: string | null) {
    try {
        localStorage.setItem(keyFor(clientId), figure);
        if (!clientId) localStorage.setItem(keyFor(null), figure);
    } catch { /* private mode */ }
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { clientId: clientId || null, figure } }));
}

/** Sex from the client's latest InBody or skinfold assessment, if any. */
function sexFromAssessments(clientId: string): Promise<Figure | null> {
    let p = asked.get(clientId);
    if (!p) {
        p = (async () => {
            const db = supabase();
            const [a, b] = await Promise.all([
                db.from('body_assessments').select('sex,measured_on').eq('client_id', clientId).not('sex', 'is', null).order('measured_on', { ascending: false }).limit(1),
                db.from('skinfold_assessments').select('sex,measured_on').eq('client_id', clientId).order('measured_on', { ascending: false }).limit(1)
            ]);
            const rows = [...((a.data || []) as { sex: string; measured_on: string }[]), ...((b.data || []) as { sex: string; measured_on: string }[])]
                .sort((x, y) => y.measured_on.localeCompare(x.measured_on));
            const sex = rows[0]?.sex;
            return sex === 'male' || sex === 'female' ? sex : null;
        })().catch(() => null);
        asked.set(clientId, p);
    }
    return p;
}

/** Which figure to show for this client (or the coach's default when no client). */
export function useFigure(clientId?: string | null): [Figure, (f: Figure) => void] {
    const [figure, setLocal] = useState<Figure>('male');

    useEffect(() => {
        let active = true;
        const saved = stored(clientId) || (clientId ? null : stored(null));
        if (saved) setLocal(saved);
        else if (clientId) void sexFromAssessments(clientId).then(sex => { if (active) setLocal(sex || stored(null) || 'male'); });
        else setLocal('male');
        const on = (e: Event) => {
            const d = (e as CustomEvent<{ clientId: string | null; figure: Figure }>).detail;
            if ((d.clientId || null) === (clientId || null)) setLocal(d.figure);
        };
        window.addEventListener(EVENT, on);
        return () => { active = false; window.removeEventListener(EVENT, on); };
    }, [clientId]);

    return [figure, (f: Figure) => setFigure(f, clientId)];
}
