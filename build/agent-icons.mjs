// Drawn agent badges (no photos of people). Keys = "avatar" in src/content/<lang>.json → agents.items.
// Each badge: gradient disc in the agent's colour + a white line icon of what the agent does.
// Parts with class "ai-move" animate when the card is hovered.
const badge = (id, from, to, body) => `<svg viewBox="0 0 96 96" aria-hidden="true">
  <defs><linearGradient id="ag-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
  <circle cx="48" cy="48" r="46" fill="url(#ag-${id})"/>
  <circle cx="48" cy="48" r="46" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>
  <g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${body}</g>
</svg>`;

export const agentIcons = {
  // logistics: truck with a check
  galochka: badge(
    "galochka",
    "#2cc4f4",
    "#0a6fb0",
    `<path d="M20 34h34v26H20zM54 42h12l8 9v9H54z"/><circle cx="30" cy="62" r="5" fill="#0a6fb0"/><circle cx="64" cy="62" r="5" fill="#0a6fb0"/>
     <path class="ai-move" d="m28 46 5 5 10-10"/>`,
  ),
  // reports: bar chart on a sheet
  zvitnyk: badge(
    "zvitnyk",
    "#7c6cff",
    "#3b2fb8",
    `<path d="M28 20h30l10 10v46H28z"/><path d="M58 20v10h10"/>
     <g class="ai-move"><path d="M37 64V52M46 64V44M55 64V48"/></g>`,
  ),
  // labels: tag with barcode
  nalipka: badge(
    "nalipka",
    "#ff9a6b",
    "#e5533a",
    `<path d="M22 40 40 22h30v30L52 70z"/><circle cx="61" cy="31" r="4"/>
     <g class="ai-move"><path d="M36 46l12 12M41 41l12 12M46 36l12 12"/></g>`,
  ),
  // PDF → table
  formatynka: badge(
    "formatynka",
    "#3ddc97",
    "#0f9a68",
    `<path d="M18 26h22v30H18z"/><path d="M23 35h12M23 42h8"/>
     <path class="ai-move" d="M44 41h10m-4-4 4 4-4 4"/>
     <path d="M58 30h20v24H58zM58 38h20M58 46h20M66 30v24"/>`,
  ),
  // measuring: tape ruler with m²
  mirka: badge(
    "mirka",
    "#ffc94d",
    "#e08a00",
    `<path d="M18 56h60v14H18z"/><path d="M26 56v6M34 56v4M42 56v6M50 56v4M58 56v6M66 56v4"/>
     <g class="ai-move"><path d="M34 26h22v22H34z"/><path d="M60 24h6l-6 7h6" stroke-width="2.6"/></g>`,
  ),
  // purchasing: cart with box
  kramar: badge(
    "kramar",
    "#ff7a59",
    "#b8362a",
    `<path d="M18 26h8l7 30h34l6-22H30"/><circle cx="38" cy="66" r="4"/><circle cx="62" cy="66" r="4"/>
     <path class="ai-move" d="M40 36h18v12H40zM49 36v12"/>`,
  ),
  // project search: magnifier over a picture
  vizualchik: badge(
    "vizualchik",
    "#2cc4f4",
    "#5b4bd8",
    `<path d="M20 26h40v30H20z"/><path d="m24 52 10-12 8 8 6-6 8 10"/>
     <g class="ai-move"><circle cx="60" cy="56" r="11"/><path d="m68 64 9 9"/></g>`,
  ),
  // 3D mock-ups: isometric cube
  maketchyk: badge(
    "maketchyk",
    "#0b2540",
    "#0a8fd0",
    `<g class="ai-move"><path d="M48 20 72 33v28L48 74 24 61V33z"/><path d="M24 33l24 13 24-13M48 46v28"/></g>`,
  ),
  // contracts: document with signature
  dogovir: badge(
    "dogovir",
    "#5b6b7f",
    "#1f2f45",
    `<path d="M28 18h28l12 12v48H28z"/><path d="M36 34h20M36 42h24M36 50h16"/>
     <path class="ai-move" d="M36 66c4-6 7-6 8 0s5 4 8-2 6-2 8 2"/>`,
  ),
  // document flow: document with a clock
  vchasnyk: badge(
    "vchasnyk",
    "#2cc4f4",
    "#0b6a9e",
    `<path d="M24 20h28l10 10v40H24z"/><path d="M32 36h18M32 44h12"/>
     <g class="ai-move"><circle cx="62" cy="62" r="13" fill="#0b6a9e"/><path d="M62 55v8l5 3"/></g>`,
  ),
  // technical support: wrench
  technobro: badge(
    "technobro",
    "#ff9a3c",
    "#c2410c",
    `<path d="M58 24a12 12 0 0 0-14 16L24 60a5 5 0 0 0 7 7l20-20a12 12 0 0 0 16-14l-7 7-7-2-2-7z"/>
     <circle class="ai-move" cx="27.5" cy="63.5" r="1.5"/>`,
  ),
  // client payments: coin into a folder
  bukhtyk: badge(
    "bukhtyk",
    "#34d399",
    "#047857",
    `<path d="M20 40h20l5 6h31v26H20z"/>
     <g class="ai-move"><circle cx="48" cy="28" r="10"/><path d="M48 23v10M45 26h5a2 2 0 0 1 0 4h-4"/></g>`,
  ),
  // drawings: set square and ruler
  konstruktor: badge(
    "konstruktor",
    "#60a5fa",
    "#1d4ed8",
    `<path d="M22 72V24l48 48z"/><path d="M32 62V48l14 14z"/>
     <path class="ai-move" d="M54 22l18 18M58 30l4-4M64 36l4-4"/>`,
  ),
  // assembly: two boxes and an arrow
  montaznik: badge(
    "montaznik",
    "#a78bfa",
    "#6d28d9",
    `<path d="M20 50h24v22H20zM52 50h24v22H52z"/>
     <path class="ai-move" d="M32 42V28h32v14M58 36l6 6 6-6"/>`,
  ),
  // costing: calculator
  prizmyk: badge(
    "prizmyk",
    "#fbbf24",
    "#b45309",
    `<path d="M30 18h36v60H30z"/><path d="M36 26h24v12H36z"/>
     <path class="ai-move" d="M38 48h2M48 48h2M58 48h2M38 58h2M48 58h2M58 58h2M38 68h2M48 68h12"/>`,
  ),
  // videos: play button on a screen
  videografik: badge(
    "videografik",
    "#f472b6",
    "#be185d",
    `<path d="M18 28h60v40H18z"/><path d="M36 76h24"/>
     <path class="ai-move" d="M43 38v20l16-10z"/>`,
  ),
  // website: browser window
  sajtik: badge(
    "sajtik",
    "#38bdf8",
    "#0369a1",
    `<path d="M18 24h60v48H18zM18 34h60"/><path d="M24 29h2M30 29h2"/>
     <path class="ai-move" d="M28 46h24M28 54h40M28 62h16"/>`,
  ),
  // search: magnifier over a sheet
  nyshporka: badge(
    "nyshporka",
    "#94a3b8",
    "#334155",
    `<path d="M22 18h28l8 8v28M22 18v56h22"/>
     <g class="ai-move"><circle cx="58" cy="60" r="10"/><path d="m65 67 9 9"/></g>`,
  ),
  // tenders: gavel
  tendernyk: badge(
    "tendernyk",
    "#c084fc",
    "#7e22ce",
    `<path d="M22 74h32"/><path d="m44 30 12-12 14 14-12 12zM50 38 28 60"/>
     <path class="ai-move" d="M62 64h12"/>`,
  ),
  // scheduled checks: calendar with a check
  kontroler: badge(
    "kontroler",
    "#2dd4bf",
    "#0f766e",
    `<path d="M20 26h56v48H20zM20 38h56M34 20v12M62 20v12"/>
     <path class="ai-move" d="m36 56 8 8 16-16"/>`,
  ),
  // statistics: rising line
  statystyka: badge(
    "statystyka",
    "#818cf8",
    "#4338ca",
    `<path d="M22 20v54h54"/>
     <path class="ai-move" d="m30 62 12-14 10 8 18-22M60 34h10v10"/>`,
  ),
  // exceptions: puzzle piece
  resolver: badge(
    "resolver",
    "#fb7185",
    "#be123c",
    `<path d="M24 34h12a6 6 0 1 1 12 0h12v12a6 6 0 1 1 0 12v12H48a6 6 0 1 0-12 0H24V58a6 6 0 1 0 0-12z"/>
     <circle class="ai-move" cx="42" cy="52" r="1.5"/>`,
  ),
  // power: lightning bolt
  svitlo: badge(
    "svitlo",
    "#facc15",
    "#a16207",
    `<path class="ai-move" d="M52 16 30 52h16l-4 28 24-38H50z"/>`,
  ),
  // messages: speech bubble with a phone
  whatsapp: badge(
    "whatsapp",
    "#4ade80",
    "#15803d",
    `<path d="M48 20a26 26 0 0 0-22 40l-4 14 14-4a26 26 0 1 0 12-50z"/>
     <path class="ai-move" d="M40 38c0 10 8 18 18 18l3-5-6-3-3 2c-3-1-5-3-6-6l2-3-3-6z"/>`,
  ),
  // company memory: book
  dovidnyk: badge(
    "dovidnyk",
    "#a3a3a3",
    "#404040",
    `<path d="M48 28c-8-6-18-6-26-4v46c8-2 18-2 26 4 8-6 18-6 26-4V24c-8-2-18-2-26 4zM48 28v46"/>
     <path class="ai-move" d="M30 38h10M30 46h10M56 38h10M56 46h10"/>`,
  ),
};
