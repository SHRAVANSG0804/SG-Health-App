# SG Health

A full-stack health & fitness app built with **Next.js 16 (App Router)**, **Supabase** (auth, Postgres, storage) and **Claude** (AI coach), ready to deploy on **Vercel**.

## Features

| # | Feature | Where |
|---|---------|-------|
| Auth | Email + password sign up / sign in / sign out | `/login`, `/signup` |
| 02 | Profile & goals: height, weight, BMI, veg/non-veg, goal weight, lose/gain kg, body-fat %, healthier lifestyle; **voice input**; **reference image** ("this is how I want to look") analysed by AI | `/profile` |
| 03 | Activity: steps, calories burned, cycling distance & time | `/activity` |
| 04 | Diet plan: calorie-deficit plan from your goal, macros, 7-day veg/non-veg meals, water target | `/diet` |
| 05 | Progress tracker: water, meals, calories, weight, **fasting timer**, reward points & product suggestions when on track | `/progress` |
| 06 | Sleep tracking | `/sleep` |
| 07 | Custom challenges + motivational videos | `/challenges` |
| 08 | AI health coach: chat, voice (speech in/out) and video-call mode | `/coach` |
| 09 | Catch-up planning: rebalances the next 3 days after missed meals/workouts | `/dashboard` |
| 10 | Weekly / monthly reports: CSV export + print/save as PDF | `/reports` |
| 11 | Wearables: Bluetooth heart-rate, CSV import, integration placeholders | `/wearables` |
| 12 | Silver / Gold / Platinum tiers | `/plans` |
| 13 | Free consultation booking (Sundays; weekly on Platinum, fortnightly on Gold) | `/consultation` |
| 14 | Community activities (yoga, marathons, blood donation…) | `/community` |
| 15 | Emergency: 112/108, nearest hospitals, preferred hospital, share location | `/emergency` + SOS button |
| 16 | Nurse / caretaker on call | `/emergency` |
| 17 | Guardian read-only access | `/guardian` |
| 18 | Friends groups: leaderboard, ratings, comments | `/friends` |

## Setup

### 1. Supabase
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the contents of [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) and run it.
3. **Authentication → URL Configuration**: set *Site URL* to your Vercel URL and add `http://localhost:3000/**` and `https://*.vercel.app/**` to *Redirect URLs*.
4. Copy **Project URL** and **anon public key** from *Project Settings → API*.

### 2. Local development
```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev
```

### 3. Deploy to Vercel
1. Import this GitHub repo at [vercel.com/new](https://vercel.com/new) (framework: Next.js, defaults are fine).
2. Add environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and optionally `ANTHROPIC_API_KEY`.
3. Deploy. Every push to `main` redeploys automatically.

## Environment variables
| Name | Required | Purpose |
|------|----------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase anon key |
| `ANTHROPIC_API_KEY` | no | Enables the AI coach and reference-image analysis (otherwise a basic rule-based coach is used) |

## Not yet connected (next steps)
- Payments for plans (Stripe / Razorpay): plan switching is currently free (`change_plan` SQL function).
- Google Fit / Fitbit / Garmin / Strava OAuth sync, and Apple Health (requires a native iOS app).
- Real hospital / nurse partner APIs: emergency currently uses phone, SMS, WhatsApp and Maps links.
- Consultation video links and an admin panel for experts / community partners.

> Health information in this app is general guidance and not medical advice.
