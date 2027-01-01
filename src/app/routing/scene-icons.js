const paths={
 navigation:'M2 6 9 3l7 3 6-3v15l-6 3-7-3-7 3z M9 3v15M16 6v15M4 13q5-6 10-2t6-1',
 skills:'M2 5q4-2 10 1 6-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14 M5 9l4 1M5 12l4 1M15 10l4-1M15 13l4-1',
 keys:'M4 5H20Q22 5 22 7V17Q22 19 20 19H4Q2 19 2 17V7Q2 5 4 5Z M5 9h.6m3 0h.6m3 0h.6m3 0h.6m3 0h.6M5 12h.6m3 0h.6m3 0h.6m3 0h.6m3 0h.6M8 15h8',
 back:'M10 5 3 12l7 7M3 12h18',right:'m9 5 7 7-7 7',down:'m5 9 7 7 7-7',up:'M5 15 12 8l7 7',x:'M5 5l14 14M5 19 19 5',
 search:'M18 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M16 15l6 6',reset:'M3 12a9 9 0 1 0 2-6M5 2v5h5',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 3',
 home:'M2 11 12 3l10 8m-18 1v8h6v-6h4v6h6v-8',
 star:'M12 2l3.1 6.6 7.2.9-5.2 5 1.3 7.2L12 18.3 5.6 21.7l1.3-7.2-5.2-5 7.2-.9z',
 check:'m4 13 5 5L20 6',swap:'M3 8h17l-5-5M21 16H4l5 5',
 mountain:'M2 18 8 7l5 7 3-4 6 8H2M14 5a2 2 0 1 1 4 0 2 2 0 0 1-4 0Z',
}
export function ico(id,size=20){return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]||paths.mountain}"/></svg>`}
export const emblem=`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.35"><circle cx="24" cy="24" r="21"/><path d="M4 29 16 13l7 9 5-6 15 15M8 34l15-12 5 9 5-4 7 8M12 36h24M18 40h12"/><circle fill="currentColor" cx="30" cy="10" r="1.8"/></svg>`
