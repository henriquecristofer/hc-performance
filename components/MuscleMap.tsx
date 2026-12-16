// HC Performance's own body drawing: front and back, with the worked muscles highlighted.
import type { Muscle, MuscleWork } from '@/lib/muscles';

const BASE = '#e4e1da';
const SKIN = '#cfcac0';

export default function MuscleMap({ work, height = 80, primary = '#b8902f', secondary = '#ecd28f', label }: {
    work: MuscleWork; height?: number; primary?: string; secondary?: string; label?: string;
}) {
    const f = (m: Muscle) => work.primary.includes(m) ? primary : work.secondary.includes(m) ? secondary : BASE;
    const w = Math.round(height * 120 / 260);
    const common = { width: w, height, viewBox: '0 0 120 260' };
    return (
        <span className="muscle-map" role="img" aria-label={label} style={{ display: 'inline-flex', gap: 2, WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
            <svg {...common} aria-hidden="true">
                <g stroke="#fff" strokeWidth="1.5">
                    <circle cx="60" cy="22" r="14" fill={SKIN} />
                    <rect x="53" y="34" width="14" height="10" fill={SKIN} />
                    <path d="M46 46 L60 40 L74 46 L70 51 L50 51 Z" fill={f('traps')} />
                    <ellipse cx="36" cy="58" rx="11" ry="10" fill={f('delts')} />
                    <ellipse cx="84" cy="58" rx="11" ry="10" fill={f('delts')} />
                    <path d="M48 51 L59 52 L59 74 Q50 78 41 72 Q39 60 48 51 Z" fill={f('chest')} />
                    <path d="M72 51 L61 52 L61 74 Q70 78 79 72 Q81 60 72 51 Z" fill={f('chest')} />
                    <ellipse cx="31" cy="83" rx="7" ry="13" fill={f('biceps')} />
                    <ellipse cx="89" cy="83" rx="7" ry="13" fill={f('biceps')} />
                    <ellipse cx="27" cy="113" rx="6" ry="15" fill={f('forearms')} />
                    <ellipse cx="93" cy="113" rx="6" ry="15" fill={f('forearms')} />
                    <circle cx="25" cy="133" r="5" fill={SKIN} />
                    <circle cx="95" cy="133" r="5" fill={SKIN} />
                    <rect x="50" y="78" width="20" height="40" rx="5" fill={f('abs')} />
                    <path d="M41 76 L48 80 L48 118 L42 110 Z" fill={f('obliques')} />
                    <path d="M79 76 L72 80 L72 118 L78 110 Z" fill={f('obliques')} />
                    <path d="M43 120 L77 120 L72 134 L48 134 Z" fill={SKIN} />
                    <ellipse cx="48" cy="162" rx="11" ry="28" fill={f('quads')} />
                    <ellipse cx="72" cy="162" rx="11" ry="28" fill={f('quads')} />
                    <ellipse cx="57" cy="150" rx="3" ry="14" fill={f('adductors')} />
                    <ellipse cx="63" cy="150" rx="3" ry="14" fill={f('adductors')} />
                    <ellipse cx="49" cy="214" rx="7" ry="22" fill={f('shins')} />
                    <ellipse cx="71" cy="214" rx="7" ry="22" fill={f('shins')} />
                    <ellipse cx="49" cy="243" rx="8" ry="4" fill={SKIN} />
                    <ellipse cx="71" cy="243" rx="8" ry="4" fill={SKIN} />
                </g>
            </svg>
            <svg {...common} aria-hidden="true">
                <g stroke="#fff" strokeWidth="1.5">
                    <circle cx="60" cy="22" r="14" fill={SKIN} />
                    <rect x="53" y="34" width="14" height="10" fill={SKIN} />
                    <path d="M45 47 L60 39 L75 47 L66 68 L60 72 L54 68 Z" fill={f('traps')} />
                    <ellipse cx="36" cy="58" rx="11" ry="10" fill={f('reardelts')} />
                    <ellipse cx="84" cy="58" rx="11" ry="10" fill={f('reardelts')} />
                    <path d="M44 63 L53 70 L55 104 L46 98 Q40 80 44 63 Z" fill={f('lats')} />
                    <path d="M76 63 L67 70 L65 104 L74 98 Q80 80 76 63 Z" fill={f('lats')} />
                    <rect x="55" y="80" width="10" height="34" rx="4" fill={f('lowerback')} />
                    <ellipse cx="31" cy="83" rx="7" ry="13" fill={f('triceps')} />
                    <ellipse cx="89" cy="83" rx="7" ry="13" fill={f('triceps')} />
                    <ellipse cx="27" cy="113" rx="6" ry="15" fill={f('forearms')} />
                    <ellipse cx="93" cy="113" rx="6" ry="15" fill={f('forearms')} />
                    <circle cx="25" cy="133" r="5" fill={SKIN} />
                    <circle cx="95" cy="133" r="5" fill={SKIN} />
                    <ellipse cx="50" cy="128" rx="10" ry="11" fill={f('glutes')} />
                    <ellipse cx="70" cy="128" rx="10" ry="11" fill={f('glutes')} />
                    <ellipse cx="48" cy="166" rx="10" ry="24" fill={f('hamstrings')} />
                    <ellipse cx="72" cy="166" rx="10" ry="24" fill={f('hamstrings')} />
                    <ellipse cx="49" cy="212" rx="8" ry="20" fill={f('calves')} />
                    <ellipse cx="71" cy="212" rx="8" ry="20" fill={f('calves')} />
                    <ellipse cx="49" cy="243" rx="8" ry="4" fill={SKIN} />
                    <ellipse cx="71" cy="243" rx="8" ry="4" fill={SKIN} />
                </g>
            </svg>
        </span>
    );
}
