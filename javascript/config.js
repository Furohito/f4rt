// ══════════════════════════════════════════════
// SONIC BASE — KONFIGURASI
// ══════════════════════════════════════════════
//
// LANGKAH 1: Buka https://supabase.com → project kamu
// LANGKAH 2: Settings → API
// LANGKAH 3: Copy "Project URL" dan "anon public" key
// LANGKAH 4: Tempel di bawah ini, gantikan teks placeholder-nya
//
// ⚠️  JANGAN lupa: anon key diawali dengan "eyJ..."
//     Bukan "sb_publishable_..." — itu bukan anon key!

const SUPABASE_URL = 'https://teqrtvhhsxheuqvihpei.supabase.co';
// Contoh: 'https://abcdefghijk.supabase.co'

const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRlcXJ0dmhoc3hoZXVxdmlocGVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg4NDg4NzUsImV4cCI6MjA5NDQyNDg3NX0.ThR4f6BsCpzLihUZ-eKGtdA2wVYktQz0t19L_0lXqKU';
// Contoh: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJ...'

// ── Storage bucket ──
const SUPABASE_STORAGE_BUCKET = 'sounds';

// ── Rate limit (anti spam upload) ──
const RATE_LIMIT_MAX = 10;             // max upload per jendela waktu
const RATE_LIMIT_WINDOW_MS = 0; // 1 jam (dalam milidetik)