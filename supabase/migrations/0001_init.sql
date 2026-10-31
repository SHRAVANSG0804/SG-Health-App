-- SG Health App: initial schema
-- Run this in Supabase Dashboard -> SQL Editor (or `supabase db push`).

-- ---------------------------------------------------------------------------
-- Profiles (one row per auth user)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  age int,
  sex text check (sex in ('male','female','other')),
  height_cm numeric,
  weight_kg numeric,
  body_fat_pct numeric,
  diet_pref text default 'veg' check (diet_pref in ('veg','non_veg','eggetarian','vegan')),
  activity_level text default 'light' check (activity_level in ('sedentary','light','moderate','active','very_active')),
  goal_type text default 'lose' check (goal_type in ('lose','gain','maintain','body_fat','healthy')),
  goal_weight_kg numeric,
  goal_body_fat_pct numeric,
  goal_weeks int default 12,
  reference_image_path text,
  reference_image_notes text,
  plan_tier text default 'silver' check (plan_tier in ('silver','gold','platinum')),
  reward_points int default 0,
  emergency_hospital text,
  emergency_hospital_phone text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Auto-create a profile row when a user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Daily tracking
-- ---------------------------------------------------------------------------
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null default current_date,
  kind text not null default 'walk' check (kind in ('walk','run','cycling','workout','yoga','other')),
  steps int default 0,
  distance_km numeric default 0,
  duration_min int default 0,
  calories_burned int default 0,
  source text default 'manual',
  created_at timestamptz default now()
);

create table if not exists public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  sleep_start timestamptz not null,
  sleep_end timestamptz not null,
  quality int check (quality between 1 and 5),
  notes text,
  created_at timestamptz default now()
);

create table if not exists public.daily_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null default current_date,
  water_ml int default 0,
  calories_eaten int default 0,
  meals_completed int default 0,
  meals_missed int default 0,
  workout_done boolean default false,
  workout_missed boolean default false,
  weight_kg numeric,
  reward_claimed boolean default false,
  primary key (user_id, log_date)
);

create table if not exists public.fasting_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  target_hours int default 16
);

-- ---------------------------------------------------------------------------
-- Challenges
-- ---------------------------------------------------------------------------
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  metric text default 'steps' check (metric in ('steps','distance_km','water_ml','fasting_hours','workouts')),
  target numeric not null default 10000,
  start_date date default current_date,
  end_date date default (current_date + 7),
  is_public boolean default true,
  created_at timestamptz default now()
);

create table if not exists public.challenge_members (
  challenge_id uuid references public.challenges(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (challenge_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Friends groups
-- ---------------------------------------------------------------------------
create table if not exists public.friend_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text unique not null default substr(md5(random()::text), 1, 8),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);

create table if not exists public.group_members (
  group_id uuid references public.friend_groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  display_name text,
  joined_at timestamptz default now(),
  primary key (group_id, user_id)
);

create table if not exists public.group_posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.friend_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text,
  target_user_id uuid references auth.users(id) on delete cascade,
  body text,
  rating int check (rating between 1 and 5),
  created_at timestamptz default now()
);

-- ---------------------------------------------------------------------------
-- Guardian access
-- ---------------------------------------------------------------------------
create table if not exists public.guardians (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  guardian_email text not null,
  guardian_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  unique (user_id, guardian_email)
);

-- ---------------------------------------------------------------------------
-- Community, consultations, emergency
-- ---------------------------------------------------------------------------
create table if not exists public.community_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text check (category in ('yoga','marathon','blood_donation','cycling','campaign','other')),
  partner text,
  city text,
  event_date timestamptz,
  description text,
  created_at timestamptz default now()
);

create table if not exists public.event_registrations (
  event_id uuid references public.community_events(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  registered_at timestamptz default now(),
  primary key (event_id, user_id)
);

create table if not exists public.consultations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_date date not null,
  slot_time text not null,
  topic text,
  status text default 'booked' check (status in ('booked','completed','cancelled')),
  created_at timestamptz default now()
);

create table if not exists public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text check (kind in ('hospital','nurse','caretaker','family','doctor')),
  name text not null,
  phone text not null,
  created_at timestamptz default now()
);

create table if not exists public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz default now()
);

-- ---------------------------------------------------------------------------
-- Helper functions (security definer avoids recursive RLS)
-- ---------------------------------------------------------------------------
create or replace function public.is_guardian_of(target uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.guardians g
    where g.user_id = target
      and (g.guardian_id = auth.uid() or lower(g.guardian_email) = lower(auth.jwt()->>'email'))
  );
$$;

create or replace function public.is_group_member(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members m where m.group_id = gid and m.user_id = auth.uid());
$$;

create or replace function public.shares_group_with(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.group_members a
    join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- Join a group by its invite code
create or replace function public.join_group(code text, name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  select id into gid from public.friend_groups where invite_code = code;
  if gid is null then raise exception 'Invalid invite code'; end if;
  insert into public.group_members (group_id, user_id, display_name)
  values (gid, auth.uid(), name) on conflict do nothing;
  return gid;
end; $$;

-- Weekly leaderboard for a group (steps + distance over the last 7 days)
create or replace function public.group_leaderboard(gid uuid)
returns table (user_id uuid, display_name text, steps bigint, distance_km numeric, calories bigint)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.display_name,
         coalesce(sum(a.steps),0)::bigint,
         coalesce(sum(a.distance_km),0),
         coalesce(sum(a.calories_burned),0)::bigint
  from public.group_members m
  left join public.activity_logs a
    on a.user_id = m.user_id and a.log_date >= current_date - 6
  where m.group_id = gid and public.is_group_member(gid)
  group by m.user_id, m.display_name
  order by 3 desc;
$$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.activity_logs enable row level security;
alter table public.sleep_logs enable row level security;
alter table public.daily_logs enable row level security;
alter table public.fasting_sessions enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
alter table public.friend_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_posts enable row level security;
alter table public.guardians enable row level security;
alter table public.community_events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.consultations enable row level security;
alter table public.emergency_contacts enable row level security;
alter table public.coach_messages enable row level security;

-- Profiles: owner full access; guardians can read
create policy "profiles owner" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles guardian read" on public.profiles for select using (public.is_guardian_of(id));

-- Owner-only tables (+ guardian read for progress data)
create policy "activity owner" on public.activity_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "activity guardian" on public.activity_logs for select using (public.is_guardian_of(user_id));
create policy "sleep owner" on public.sleep_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "sleep guardian" on public.sleep_logs for select using (public.is_guardian_of(user_id));
create policy "daily owner" on public.daily_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "daily guardian" on public.daily_logs for select using (public.is_guardian_of(user_id));
create policy "fasting owner" on public.fasting_sessions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "fasting guardian" on public.fasting_sessions for select using (public.is_guardian_of(user_id));
create policy "consult owner" on public.consultations for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "emergency owner" on public.emergency_contacts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "coach owner" on public.coach_messages for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Guardians: the user manages their guardians; the guardian can see the link
create policy "guardians owner" on public.guardians for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "guardians self" on public.guardians for select
  using (guardian_id = auth.uid() or lower(guardian_email) = lower(auth.jwt()->>'email'));

-- Challenges
create policy "challenges read" on public.challenges for select using (is_public or created_by = auth.uid());
create policy "challenges write" on public.challenges for insert with check (created_by = auth.uid());
create policy "challenges own" on public.challenges for delete using (created_by = auth.uid());
create policy "cm read" on public.challenge_members for select using (true);
create policy "cm join" on public.challenge_members for insert with check (user_id = auth.uid());
create policy "cm leave" on public.challenge_members for delete using (user_id = auth.uid());

-- Friend groups
create policy "groups read" on public.friend_groups for select using (public.is_group_member(id) or created_by = auth.uid());
create policy "groups create" on public.friend_groups for insert with check (created_by = auth.uid());
create policy "gm read" on public.group_members for select using (public.is_group_member(group_id));
create policy "gm insert self" on public.group_members for insert with check (user_id = auth.uid());
create policy "gm leave" on public.group_members for delete using (user_id = auth.uid());
create policy "posts read" on public.group_posts for select using (public.is_group_member(group_id));
create policy "posts write" on public.group_posts for insert with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy "posts delete" on public.group_posts for delete using (user_id = auth.uid());

-- Community events: anyone signed in can read; registrations are per user
create policy "events read" on public.community_events for select using (auth.role() = 'authenticated');
create policy "reg owner" on public.event_registrations for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Storage bucket for reference images ("this is how I want to look")
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('reference-images', 'reference-images', false)
on conflict (id) do nothing;

create policy "ref images owner rw" on storage.objects for all
  using (bucket_id = 'reference-images' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'reference-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Sample community events
-- ---------------------------------------------------------------------------
insert into public.community_events (title, category, partner, city, event_date, description) values
  ('Sunrise Yoga in the Park', 'yoga', 'Local Yoga Collective', 'Pune', now() + interval '3 days', 'Free 60-minute guided session for all levels.'),
  ('City 10K Run', 'marathon', 'Runners Club', 'Mumbai', now() + interval '14 days', 'Timed 10K with medals for finishers.'),
  ('Blood Donation Drive', 'blood_donation', 'Red Cross Chapter', 'Bengaluru', now() + interval '7 days', 'Donate blood and save lives. Snacks provided.'),
  ('Weekend Cycling Ride', 'cycling', 'Pedal Pushers', 'Delhi', now() + interval '5 days', '25 km group ride at an easy pace.')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Protect reward points & plan tier from direct client edits
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_fields()
returns trigger language plpgsql as $$
begin
  if current_user = 'authenticated' and (
       new.reward_points is distinct from old.reward_points
    or new.plan_tier is distinct from old.plan_tier) then
    raise exception 'reward_points and plan_tier can only be changed by the server';
  end if;
  return new;
end; $$;

drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields before update on public.profiles
for each row execute function public.protect_profile_fields();

-- Award daily on-track reward points once per day (multiplied by plan tier)
create or replace function public.claim_daily_reward()
returns int language plpgsql security definer set search_path = public as $$
declare
  log public.daily_logs;
  tier text;
  pts int;
begin
  select * into log from public.daily_logs where user_id = auth.uid() and log_date = current_date;
  if log is null then raise exception 'Log some progress first'; end if;
  if log.reward_claimed then raise exception 'Already claimed today'; end if;
  if log.meals_completed < 3 or log.water_ml < 1500 then raise exception 'Not on track yet today'; end if;
  select plan_tier into tier from public.profiles where id = auth.uid();
  pts := 10 * case tier when 'platinum' then 3 when 'gold' then 2 else 1 end;
  update public.daily_logs set reward_claimed = true where user_id = auth.uid() and log_date = current_date;
  update public.profiles set reward_points = reward_points + pts where id = auth.uid();
  return pts;
end; $$;

-- Change subscription tier.
-- TODO: replace with a payment-provider webhook (e.g. Stripe/Razorpay) before going live.
create or replace function public.change_plan(tier text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if tier not in ('silver','gold','platinum') then raise exception 'Invalid plan'; end if;
  update public.profiles set plan_tier = tier where id = auth.uid();
end; $$;
