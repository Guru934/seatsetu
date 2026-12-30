# SeatSetu — Supabase Setup Guide (Guru ke liye)

SeatSetu do modes me chalta hai:
- **Demo Mode** (default, koi env var nahi): `/demo` localStorage par chalta hai.
- **Supabase Mode** (keys set karne ke baad): `/login` aur `/app` real auth + Postgres DB use karte hain. `/demo` hamesha public demo rahega.

---

## Step 1: Free Supabase project banao
1. https://supabase.com/dashboard par login karo.
2. **New project** click karo.
3. Naam rakho: **`seatsetu`** (TableLeaf se **alag** project rakhna).
4. Region: **South Asia (Mumbai)** select karo (Patna ke liye sabse fast).
5. Strong database password save kar lo aur project create hone do (~1 minute).

## Step 2: Database tables aur RLS run karo
1. Left sidebar me **SQL Editor** kholo.
2. **New query** click karo.
3. Is repo ke `supabase/migrations/0001_init.sql` ka **poora content** copy-paste karo.
4. **Run** button dabao.
5. `Success. No rows returned` dikhega — matlab saare 6 tables (`libraries`, `blocks`, `shifts`, `students`, `payments`, `waiting_list`), indexes, unique double-booking constraint aur RLS policies ready hain.

*(Optional testing tip:)* **Authentication → Providers → Email** me agar chaho toh local testing ke liye **Confirm email** OFF kar sakte ho taaki signup ke turant baad `/app` khul jaye. Production launch par ON rakhna.

## Step 3: API Keys copy karke `.env.local` banao
1. Supabase Dashboard me **Project Settings → API** (ya **API Keys**) kholo.
2. `.env.local.example` ko copy karke `.env.local` naam do:
   ```bash
   cp .env.local.example .env.local
   ```
3. `.env.local` me ye dono values paste karo:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_PUBLIC_KEY
   ```

> **WARNING (Zaroori):** `service_role` key kabhi kisi ke saath share **mat** karna, aur kabhi `.env.local` ya frontend code me `NEXT_PUBLIC_` ke saath **mat** daalna! Sirf **`anon` / `publishable` public key** use karo.

## Step 4: Dev server restart karo
```bash
npm run dev
```
- `http://localhost:3000/login` — Sign up / Sign in page
- `http://localhost:3000/app` — Live library app (pehle login par setup wizard dikhega)
- `http://localhost:3000/demo` — Public localStorage demo (hamesha available)
