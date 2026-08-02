-- ============================================================
-- 003: Inventory
-- ============================================================

create sequence if not exists item_code_seq start 1;

create table if not exists inventory_items (
  id uuid primary key default uuid_generate_v4(),
  item_code text not null unique default ('ITM-' || lpad(nextval('item_code_seq')::text, 6, '0')),
  photo_url text,
  name text not null,
  category_id uuid not null references categories(id) on delete restrict,
  size text,
  color text,
  brand text,
  grade item_grade not null default 'B',
  purchase_cost numeric(12,2) not null default 0 check (purchase_cost >= 0),
  selling_price numeric(12,2) not null default 0 check (selling_price >= 0),
  branch_id uuid not null references branches(id) on delete restrict,
  status item_status not null default 'available',
  low_stock_threshold int not null default 5,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_inventory_branch on inventory_items(branch_id);
create index if not exists idx_inventory_status on inventory_items(status);
create index if not exists idx_inventory_category on inventory_items(category_id);
create index if not exists idx_inventory_search on inventory_items using gin (
  to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(brand,'') || ' ' || coalesce(color,'') || ' ' || coalesce(size,''))
);

comment on table inventory_items is 'Every physical clothing item tracked individually. Wholesale packages consume items from here too, so retail and wholesale never double count stock.';
