-- ============================================================
-- 002: Core Tables — Branches, Profiles (users), Categories
-- ============================================================

create table if not exists branches (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  type branch_type not null default 'retail',
  address text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table branches is 'The two physical business locations (retail store, wholesale store) plus any future branches.';

-- profiles extends auth.users 1:1. Row is created by trigger on signup (see 008_functions_triggers.sql)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role user_role not null default 'cashier',
  branch_id uuid references branches(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table profiles is 'App-level user profile + role + assigned branch. Owner/Manager may have branch_id null (all-branch access).';

create table if not exists categories (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_branch on profiles(branch_id);
create index if not exists idx_profiles_role on profiles(role);
