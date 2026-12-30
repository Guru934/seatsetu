# SeatSetu — Admin Dashboard & Subscription Guide (Hinglish)

Ye guide Guru (Gps Labs) ke liye hai. Abhi SeatSetu **manual UPI activation**
model par chalta hai — koi payment gateway nahi hai.

> **Security Note (RLS):** `public.subscriptions` table par Row-Level Security
> enabled hai. Library owner sirf apna plan **dekh (SELECT)** sakta hai — wo
> khud apna plan INSERT, UPDATE ya DELETE **nahi** kar sakta.
> Migration `0004_admin.sql` ke baad `public.admin_users` me listed email ko
> `/admin` dashboard se sab libraries dekhne (SELECT) aur `subscriptions`
> update karne ka access milta hai.

---

## A. `/admin` Dashboard kaise kholein

1. Pehle Muse `supabase/migrations/0004_admin.sql` Supabase me apply karein.
   - Is migration me Guru ka email (`gurugovind6516@gmail.com`) already
     `public.admin_users` me seeded hai.
2. Live site par **`/login`** kholein aur **usi admin email** se signup (agar
   account nahi hai) ya login karein.
3. Uske baad **`https://seatsetu.vercel.app/admin`** open karein.
   - Login nahi hoga to `/login` par redirect hoga.
   - Kisi non-admin email se login hoga to *"Ye page sirf admin ke liye hai"*
     message aur Logout button dikhega.

---

## B. Dashboard se Plan Activate / Extend kaise karein

1. `/admin` par upar summary cards dikhte hain:
   - Kul Libraries, Trial par, Paid Active, Expired, Is Mahine Collected,
     Kul Students.
2. Search bar (library naam / area / city / owner phone) aur status filter chips
   (`Sab`, `Trial`, `Paid`, `Expired`) se library dhoondhein.
3. Har library par 3 action buttons hain:
   - **Basic +1m** — Basic plan (₹499/mo) 1 mahina activate/extend karein.
   - **Pro +1m** — Pro plan (₹999/mo) 1 mahina activate/extend karein.
   - **Trial +7d** — Free trial +7 din extend karein.
4. Button dabate hi **Confirm modal** khulega aur nayi expiry date dikhayega.
   - **Trial ke bache din safe:** Activate karte waqt formula hai:
     `greatest(now, trial_ends_at, current_period_end) + 1 month`.
5. **Confirm & Update** dabate hi database update hoga aur list auto-refresh
   ho jayegi.

---

## C. Naya Admin Email add karne ki SQL

Supabase Dashboard → **SQL Editor** → **New query** me run karein:

```sql
insert into public.admin_users (email)
values ('naya-admin@example.com')
on conflict (email) do nothing;
```

Admin access hatane ke liye:

```sql
delete from public.admin_users
where email = 'purana-admin@example.com';
```

*(Note: `public.admin_users` par client policies nahi hain — ye table sirf
SQL Editor / service role se manage hoti hai.)*

---

## D. Apna UPI ID add karne ka step (jab ready ho)

File: `src/lib/billing.ts`
- `PAYMENT_UPI_ID` me apna Gps Labs UPI ID daalein (jaise `"gpslabs@upi"`).
- Jab tak ye `""` (khaali) hai, Plan Picker / Paywall par
  `"Payment ke liye Gps Labs se sampark karein."` dikhega.
- Value bharne ke baad chosen plan ke amount ke saath seedhe
  **UPI Pay (`upi://pay?...`)** button dikhne lagega.

---

## E. Backup: Purani SQL Guide (Direct SQL Editor se)

Agar kabhi `/admin` dashboard ke bina seedhe SQL Editor se plan check ya
activate karna ho:

### 1. Sab libraries aur unka subscription status dekhein

```sql
select
  l.id as library_id,
  l.name as library_name,
  l.area,
  u.email as owner_email,
  s.plan,
  s.trial_ends_at,
  s.current_period_end,
  case
    when s.plan = 'trial' and s.trial_ends_at > now() then 'trial'
    when s.plan in ('basic', 'pro') and s.current_period_end > now() then 'active'
    else 'expired'
  end as derived_status,
  case
    when s.plan = 'trial' then greatest(0, ceil(extract(epoch from (s.trial_ends_at - now())) / 86400))
    when s.current_period_end is not null then greatest(0, ceil(extract(epoch from (s.current_period_end - now())) / 86400))
    else 0
  end as days_left
from public.libraries l
left join auth.users u on u.id = l.owner_id
left join public.subscriptions s on s.library_id = l.id
order by l.created_at desc;
```

### 2. Basic plan (₹499/month) — 1 mahina activate karein

```sql
update public.subscriptions s
set
  plan = 'basic',
  current_period_end = greatest(
    coalesce(s.current_period_end, now()),
    coalesce(s.trial_ends_at, now()),
    now()
  ) + interval '1 month'
from public.libraries l
join auth.users u on u.id = l.owner_id
where s.library_id = l.id
  and u.email = 'owner@example.com';
```

### 3. Pro plan (₹999/month) — 1 mahina activate karein

```sql
update public.subscriptions s
set
  plan = 'pro',
  current_period_end = greatest(
    coalesce(s.current_period_end, now()),
    coalesce(s.trial_ends_at, now()),
    now()
  ) + interval '1 month'
from public.libraries l
join auth.users u on u.id = l.owner_id
where s.library_id = l.id
  and u.email = 'owner@example.com';
```

### 4. Free trial extend karein (e.g. +7 din)

```sql
update public.subscriptions s
set
  plan = 'trial',
  trial_ends_at = greatest(coalesce(s.trial_ends_at, now()), now()) + interval '7 days'
from public.libraries l
join auth.users u on u.id = l.owner_id
where s.library_id = l.id
  and u.email = 'owner@example.com';
```
