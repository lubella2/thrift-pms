-- ============================================================
-- 001: Extensions & Enums
-- ============================================================
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

do $$ begin
  create type user_role as enum ('owner', 'manager', 'cashier');
exception when duplicate_object then null; end $$;

do $$ begin
  create type branch_type as enum ('retail', 'wholesale');
exception when duplicate_object then null; end $$;

do $$ begin
  create type item_status as enum ('available', 'reserved', 'sold');
exception when duplicate_object then null; end $$;

do $$ begin
  create type item_grade as enum ('A', 'B', 'C');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_method as enum ('cash', 'bank_transfer', 'mobile_payment');
exception when duplicate_object then null; end $$;

do $$ begin
  create type sale_type as enum ('retail', 'wholesale');
exception when duplicate_object then null; end $$;

do $$ begin
  create type package_status as enum ('active', 'inactive');
exception when duplicate_object then null; end $$;

do $$ begin
  create type wholesale_completion_status as enum ('in_progress', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type reservation_status as enum ('active', 'completed', 'expired', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type transfer_status as enum ('pending', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;
