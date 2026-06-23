-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Profiles Table (extends Supabase auth.users)
create table public.profiles (
    id uuid references auth.users on delete cascade primary key,
    full_name text not null,
    phone text,
    role text default 'user' check (role in ('user', 'admin', 'trusted_contact', 'police')),
    created_at timestamptz default now()
);

-- Enable Row Level Security
alter table public.profiles enable row level security;

-- 2. Trusted Contacts Table
create table public.trusted_contacts (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references public.profiles(id) on delete cascade not null,
    name text not null,
    phone text not null,
    email text,
    notify_sms boolean default true,
    created_at timestamptz default now()
);

alter table public.trusted_contacts enable row level security;

-- 3. SOS Events Table
create table public.sos_events (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references public.profiles(id) on delete cascade not null,
    latitude float8 not null,
    longitude float8 not null,
    triggered_at timestamptz default now(),
    resolved_at timestamptz,
    status text default 'active' check (status in ('active', 'resolved')),
    trigger_method text default 'manual'
);

alter table public.sos_events enable row level security;

-- 4. Incident Reports Table
create table public.incident_reports (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references public.profiles(id) on delete cascade not null,
    title text not null,
    description text,
    latitude float8 not null,
    longitude float8 not null,
    time_of_incident timestamptz default now(),
    created_at timestamptz default now()
);

alter table public.incident_reports enable row level security;

-- 5. Unsafe Zones Table
create table public.unsafe_zones (
    id uuid default gen_random_uuid() primary key,
    label text not null,
    latitude float8 not null,
    longitude float8 not null,
    radius_meters int not null,
    severity text not null check (severity in ('high', 'medium', 'low')),
    source text not null check (source in ('crime_reports', 'time_of_day', 'manual', 'ai_generated')),
    created_at timestamptz default now()
);

alter table public.unsafe_zones enable row level security;

-- 6. AI Chat Sessions Table
create table public.chat_sessions (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references public.profiles(id) on delete cascade not null,
    messages jsonb default '[]'::jsonb not null,
    created_at timestamptz default now()
);

alter table public.chat_sessions enable row level security;

-- --- SECURITY POLICIES (RLS) ---
-- For simple deployment/testing, we grant public read/write or user-specific permissions.

create policy "Allow read profiles" on public.profiles for select using (true);
create policy "Allow insert/update profiles" on public.profiles for all using (true);

create policy "Allow all actions on trusted_contacts" on public.trusted_contacts for all using (true);

create policy "Allow all actions on sos_events" on public.sos_events for all using (true);

create policy "Allow all actions on incident_reports" on public.incident_reports for all using (true);

create policy "Allow all actions on unsafe_zones" on public.unsafe_zones for all using (true);

create policy "Allow all actions on chat_sessions" on public.chat_sessions for all using (true);

-- --- AUTOMATIC PROFILE CREATION TRIGGER ---
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'role', 'user')
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
