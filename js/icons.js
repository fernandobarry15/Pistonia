// Iconos vectoriales propios: no requieren conexión ni librerías externas.
const paths = {
    wallet: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18m-5 5h2"/>',
    home: '<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
    users: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5"/>',
    car: '<path d="m5 7 2-4h10l2 4 2 3v7H3v-7zM3 17v3m18-3v3M3 11h18M7 14h1m8 0h1"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-14 4h3m4 0h3m-10 3h3"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v4H9zM9 12h6m-6 4h6"/>',
    wrench: '<path d="M21 5a6 6 0 0 1-8 8l-7 8a2 2 0 0 1-3-3l8-7a6 6 0 0 1 8-8l-4 4 2 2z"/>',
    history: '<path d="M3 12a9 9 0 1 1 3 7M3 5v7h7m2-5v5l4 2"/>',
    chart: '<path d="M3 3v18h18M7 17v-5m5 5V7m5 10V4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m10 3 4 0 1 3 3 1 3 3v4l-3 1-1 3-3 3h-4l-1-3-3-1-3-3v-4l3-1 1-3z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    gauge: '<path d="M3 18a10 10 0 1 1 18 0M12 12l4-5M6 12h1m10 0h1M12 4v2"/><circle cx="12" cy="12" r="1.5"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0v5l2 3H4l2-3zM10 21h4"/>',
    shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6"/>',
    truck: '<path d="M3 5h11v12H3zM14 9h4l3 4v4h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    user: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>'
};

export function icon(name, extraClass = '') {
    return `<svg class="svg-icon ${extraClass}" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="1.8" stroke-linecap="round"
        stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.clipboard}</svg>`;
}
