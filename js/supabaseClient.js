/* =========================================================
   ISI BAGIAN INI dengan data dari project Supabase kamu.
   Cara mendapatkannya ada di README.md, Langkah 2.
   ========================================================= */
const SUPABASE_URL = "https://jqdobmeghtqhljfeorfm.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_9-AWC7mfUR6dlLvxpnEfzg_bP6PYvKl";

// Jangan diubah di bawah ini
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    flowType: "pkce",
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
});
