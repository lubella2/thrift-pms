-- ============================================================
-- 007: Audit Logs, Notifications, Settings
-- ============================================================

create table if not exists audit_logs (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) on delete set null,
  action text not null,             -- e.g. 'item.delete', 'sale.void', 'package_template.update'
  entity_type text not null,        -- e.g. 'inventory_items'
  entity_id uuid,
  details jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_entity on audit_logs(entity_type, entity_id);
create index if not exists idx_audit_logs_user on audit_logs(user_id);

create table if not exists notifications (
  id uuid primary key default uuid_generate_v4(),
  type text not null,               -- 'low_inventory' | 'reservation_expiry' | 'transfer_completed' | 'package_completed'
  message text not null,
  branch_id uuid references branches(id) on delete cascade,
  related_entity_type text,
  related_entity_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_read on notifications(is_read);
create index if not exists idx_notifications_branch on notifications(branch_id);

create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);

comment on table settings is 'Single-row-per-key store for business_name, system preferences, etc.';
