/* ==========================================================================
   config.js — where the waitlist and feedback forms send their data.

   FirstPlan has no server of its own. Instead, the forms send data straight
   to a Supabase database over its web API (Supabase is a hosted Postgres
   database with a built-in API).

   Is it safe to put this key in public code? Yes. This is the "publishable"
   key, which is meant to be public. The database's Row Level Security rules
   only let this key ADD rows to the two tables. It can't read, change or
   delete anything, so nobody can see who else signed up.

   Leave these empty and the forms simply stay hidden.
   ========================================================================== */
const BACKEND = {
  url: "https://nmrljzlpnqrlzjfofqcm.supabase.co",
  key: "sb_publishable_fczwL-aNpTvsYCoEeT5ihw_RzL-sk3D", // publishable = safe to be public
};
