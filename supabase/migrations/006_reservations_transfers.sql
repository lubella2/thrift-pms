-- ============================================================
-- 006: Reservations & Inter-branch Transfers
-- ============================================================

create table if not exists reservations (
  id uuid primary key default uuid_generate_v4(),
  customer_id uuid not null references customers(id) on delete restrict,
  branch_id uuid not null references branches(id) on delete restrict,
  reserved_by uuid not null references profiles(id) on delete restrict,
  reservation_date timestamptz not null default now(),
  expiration_date timestamptz not null,
  status reservation_status not null default 'active',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reservations_status on reservations(status);
create index if not exists idx_reservations_expiration on reservations(expiration_date);
create index if not exists idx_reservations_customer on reservations(customer_id);

create table if not exists reservation_items (
  id uuid primary key default uuid_generate_v4(),
  reservation_id uuid not null references reservations(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete restrict,
  unique (inventory_item_id) -- an item can only be actively reserved once; enforced further by status trigger
);

create table if not exists transfers (
  id uuid primary key default uuid_generate_v4(),
  source_branch_id uuid not null references branches(id) on delete restrict,
  destination_branch_id uuid not null references branches(id) on delete restrict,
  transferred_by uuid not null references profiles(id) on delete restrict,
  status transfer_status not null default 'pending',
  notes text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  check (source_branch_id <> destination_branch_id)
);

create table if not exists transfer_items (
  id uuid primary key default uuid_generate_v4(),
  transfer_id uuid not null references transfers(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete restrict
);

create index if not exists idx_transfer_items_transfer on transfer_items(transfer_id);
