const SUPABASE_URL =
  "https://zqmtvbzpozhkahkgdjbh.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_RL7e0CrWC7wmKU5OYPvd9Q_K8VJtkyQ";

if (!window.supabase) {
  throw new Error(
    "Supabase library was not loaded. Check the CDN script in the HTML file."
  );
}

window.supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);