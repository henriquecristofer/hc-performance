// Small line icons for the navigation (24x24, stroke = currentColor).
const PATHS: Record<string, string[]> = {
    overview: ['M3 3h7v9H3z', 'M14 3h7v5h-7z', 'M14 12h7v9h-7z', 'M3 16h7v5H3z'],
    train: ['M6 8v8', 'M18 8v8', 'M3 10v4', 'M21 10v4', 'M6 12h12'],
    calendar: ['M4 5h16v16H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4', 'M8 14h2', 'M14 14h2', 'M8 18h2'],
    clients: ['M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M2 21a7 7 0 0 1 14 0', 'M17 4a3.5 3.5 0 0 1 0 7', 'M19 14a5 5 0 0 1 3 7'],
    programs: ['M8 4h8v3H8z', 'M6 5H5v16h14V5h-1', 'M9 12h6', 'M9 16h6'],
    library: ['M4 4h4v16H4z', 'M10 4h4v16h-4z', 'M16 5l3.5-1 2.5 15.5-3.5 1z'],
    exercises: ['M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14l-8-4-8 4z'],
    notes: ['M5 3h10l4 4v14H5z', 'M15 3v4h4', 'M8 12h8', 'M8 16h6'],
    analytics: ['M4 20V4', 'M4 20h16', 'M7 15l4-5 3 3 5-6'],
    body: ['M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', 'M5 9l7 1 7-1', 'M12 10v5', 'M9 21l3-6 3 6'],
    log: ['M12 8v4l3 2', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z'],
    signout: ['M10 4H5v16h5', 'M15 8l4 4-4 4', 'M19 12H9'],
    menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
    close: ['M6 6l12 12', 'M18 6L6 18'],
    nutrition: ['M12 8c-1.6-2-7-2.2-7 3.5C5 16 8 21 10.5 21c.8 0 1-.4 1.5-.4s.7.4 1.5.4C16 21 19 16 19 11.5 19 5.8 13.6 6 12 8z', 'M12 8c0-2 1-3.5 3-4.5'],
    coach: ['M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M2 21a7 7 0 0 1 14 0', 'M16 10l2 2 4-4'],
    pill: ['M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7z', 'M8.5 8.5l7 7'],
    brand: ['M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z'],
    camera: ['M4 8h3l2-3h6l2 3h3v12H4z', 'M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z']
};

export default function NavIcon({ name, className = 'h-5 w-5' }: { name: keyof typeof PATHS | string; className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
            {(PATHS[name] || []).map(d => <path key={d} d={d} />)}
        </svg>
    );
}
