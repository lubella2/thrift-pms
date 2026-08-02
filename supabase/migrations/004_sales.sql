-- ============================================================
-- 004: Customers & Sales (retail + shared header for wholesale)
-- ============================================================

create table if not exists customers (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  shop_name text,
  phone text,
  city text,
  address text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_phone on customers(phone);
create index if not exists idx_customers_search on customers using gin (
  to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(shop_name,'') || ' ' || coalesce(phone,''))
);

create sequence if not exists receipt_no_seq start 1;

create table if not exists sales (
  id uuid primary key default uuid_generate_v4(),
  receipt_number text not null unique default ('RCT-' || lpad(nextval('receipt_no_seq')::text, 7, '0')),
  branch_id uuid not null references branches(id) on delete restrict,
  cashier_id uuid not null references profiles(id) on delete restrict,
  customer_id uuid references customers(id) on delete set null,
  sale_type sale_type not null default 'retail',
  payment_method payment_method not null default 'cash',
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  is_voided boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_sales_branch on sales(branch_id);
create index if not exists idx_sales_cashier on sales(cashier_id);
create index if not exists idx_sales_created on sales(created_at);
create index if not exists idx_sales_customer on sales(customer_id);

-- Retail line items (one row per item sold at its own price)
create table if not exists sale_items (
  id uuid primary key default uuid_generate_v4(),
  sale_id uuid not null references sales(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete restrict,
  price_at_sale numeric(12,2) not null check (price_at_sale >= 0),
  created_at timestamptz not null default now(),
  unique (inventory_item_id) -- an item can only ever be sold once
);

create index if not exists idx_sale_items_sale on sale_items(sale_id);
