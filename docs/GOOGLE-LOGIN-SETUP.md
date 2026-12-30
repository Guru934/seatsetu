# SeatSetu — Google Login Setup Guide (Hinglish)

Ye guide Guru ke liye hai. Code me **"Google se login karein"** button ready hai.
Jab tak aap Google OAuth setup nahi karte, button dabane par owner ko friendly
message dikhega: *"Google login abhi setup ho raha hai, email se login karein."*

> **Important:** Client Secret kabhi code, git, ya docs me paste **mat** karein.
> Sirf Supabase Dashboard me paste karein.

---

## Step 1: Google Cloud Console me project banayein

1. [https://console.cloud.google.com/](https://console.cloud.google.com/) open karein aur apne Google account se login karein.
2. Upar project dropdown par click karein → **New Project**.
3. Project name: **SeatSetu** → **Create** dabayein.
4. Naya project select kar lein.

## Step 2: OAuth consent screen configure karein

1. Left menu: **APIs & Services → OAuth consent screen** (ya Google Auth Platform → Branding/Audience).
2. User Type: **External** chunein → **Create**.
3. Basic details bharein:
   - **App name:** `SeatSetu`
   - **User support email:** apna email
   - **Developer contact email:** apna email
4. Scopes default rehne dein (`openid`, `email`, `profile`).
5. **Save and Continue** karke finish karein. (Launch se pehle status **Publish App** kar dein taaki koi bhi library owner login kar sake.)

## Step 3: Web OAuth Client ID & Secret banayein

1. Left menu: **APIs & Services → Credentials** → **+ Create Credentials → OAuth client ID**.
2. Application type: **Web application**.
3. Name: `SeatSetu Web`.
4. **Authorized redirect URIs** me ye exact URL add karein:
   ```text
   https://ubwqdibessdjycjfmmif.supabase.co/auth/v1/callback
   ```
5. **Create** par click karein.
6. Jo popup aayega usse **Client ID** aur **Client Secret** copy karke safely rakhein.

## Step 4: Supabase Dashboard me Google Provider enable karein

1. Supabase Dashboard open karein → **seatsetu** project.
2. Left menu: **Authentication → Providers → Google**.
3. **Enable Sign in with Google** toggle ON karein.
4. **Client ID (for OAuth)** aur **Client Secret (for OAuth)** paste karein.
5. **Save** dabayein.

## Step 5: Test karein

1. `https://seatsetu.vercel.app/login` open karein.
2. **"Google se login karein"** button dabayein.
3. Google account choose karne ke baad aap seedhe `/app` par redirect ho jayenge.
