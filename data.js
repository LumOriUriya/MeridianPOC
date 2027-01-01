// MERIDIAN: a fictional tower (Lumgate sector demo). No real city, developer, address or phone number.
// "LumOU DB" (Supabase). The anon key is public by design; RLS lets anon read units and insert leads only.
window.DB = {
  url: "https://hjlxuihsfsmnypzvrpwr.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqbHh1aWhzZnNtbnlwenZycHdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMTUwMjMsImV4cCI6MjExMTg5MTAyM30.Y1mDdNGX3MtqXDED7kO2zLrP9juIHU2zxB2YaG1a4V4",
  schema: "meridian",
};

// Contact for the accessibility statement and privacy page. A placeholder is never shown.
window.SITE = { email: "accessibility@example.com", a11yChecked: "2026-12-18" };
window.isPlaceholder = (s) => !s || /example|sample|placeholder|test@|הדוגמה|примерн|المثال/i.test(String(s));

// Fallback for meridian.units (the site works before setup.sql is run). Top of the tower first.
window.UNITS = [
  { group_key: "penthouse", sort: 1, name: { en: "The Meridian Penthouse", he: "פנטהאוז מרידיאן", ru: "Пентхаус Meridian", ar: "بنتهاوس ميريديان" }, floors: "52", size_min: 410, size_max: 410, bedrooms: "4", price_from: 48000000, available: 1 },
  { group_key: "horizon", sort: 2, name: { en: "Horizon residences", he: "דירות האופק", ru: "Резиденции «Горизонт»", ar: "مساكن الأفق" }, floors: "39–51", size_min: 260, size_max: 340, bedrooms: "4–5", price_from: 21000000, available: 3 },
  { group_key: "sky", sort: 3, name: { en: "Sky residences", he: "דירות השמיים", ru: "Резиденции «Небо»", ar: "مساكن السماء" }, floors: "25–38", size_min: 210, size_max: 280, bedrooms: "4", price_from: 14500000, available: 5 },
  { group_key: "sea", sort: 4, name: { en: "Sea residences", he: "דירות הים", ru: "Резиденции «Море»", ar: "مساكن البحر" }, floors: "13–24", size_min: 170, size_max: 230, bedrooms: "3–4", price_from: 9800000, available: 9 },
  { group_key: "garden", sort: 5, name: { en: "Garden residences", he: "דירות הגן", ru: "Резиденции «Сад»", ar: "مساكن الحديقة" }, floors: "3–12", size_min: 140, size_max: 190, bedrooms: "3", price_from: 6900000, available: 6 },
];

// Floor bands on the tower crop (img/tower-*.webp, 1296x2160 px). Floor n spans [BASE - n*H, BASE - (n-1)*H].
window.TOWER = { w: 1296, h: 2160, base: 2050, roof: 190, crown: 176, floors: 52, left: [500, 516], right: [800, 784],
  bands: { garden: [3, 12], sea: [13, 24], sky: [25, 38], horizon: [39, 51], penthouse: [52, 52] } };

// Scroll film: 5 clips x 121 frames (24 fps). film/d = 1920x1080 desktop, film/m = 1080x1920 phone (framed on the subject).
// cam (desktop only): per clip [frame, zoom, shiftX toward inline-end (share of viewport width), shiftY (share of height)].
// It moves the tower and the model away from the stage text; the edges are extended from the frame's own edge pixels.
// A 5th element 1 makes shiftX physical (not mirrored in RTL) and a share of the free slack: -1 = frame flush with the right edge.
// A 5th element 2: zoom is the frame width as a share of the viewport width (so every aspect gets the same framing) and shiftX is
// a share of the slack toward inline-end (1 = frame flush with the inline-start edge), so the edges are never extended.
// side: holds whose text side is set by the photo, in every language (l / r). Frames come in packs: film/<d|m>/c<n><a|b>.bin
// (a = odd frames, b = even), each the frames' own webp files back to back, so the whole film is 10 requests.
window.FILM = {
  clips: 5, frames: 121, hold: 0.22, end: 0.6, vh: { d: 760, m: 660 },
  mCross: [2, 3], // phone: these clips become a crossfade between their two stills
  // Slot for the arrival sequence (terrace pool, glass doors, living room, wooden doors): add its stills as holds and its
  // clips as packs, raise clips, add their cam rows, chapter names (ch<k>) and material lines (mt<k>_1..3); film.js follows.
  cam: {
    1: [[1, 1, 0, 0], [75, 1, 0, 0], [121, 1, 0.16, 0]],
    2: [[1, 1, 0.16, 0], [36, 1, 0.16, 0], [95, 0.74, 0.1, -0.06], [121, 0.74, 0.1, -0.06]],
    3: [[1, 0.74, 0.1, -0.06], [14, 0.74, 0.1, -0.06], [50, 1, 0, 0], [121, 1, 0, 0]],
    4: [[1, 1, 0, 0], [50, 1, 0, 0], [121, 1.2, -1, 0, 1]], // hold 5: the bed moves left, clear of the text over the window
    5: [[1, 1.2, -1, 0, 1], [14, 1.2, -1, 0, 1], [60, 1, 0, 0], [70, 1, 0, 0], [121, 1.44, 1, -0.05, 2]], // hold 6: the tub moves clear of the stage text
  },
  side: { 4: "l", 5: "r" },
};
