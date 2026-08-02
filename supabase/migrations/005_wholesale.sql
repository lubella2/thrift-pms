-- ============================================================
-- 005: Wholesale Package Templates & Wholesale Packages
-- ============================================================

create table if not exists package_templates (
  id uuid primary key default uuid_generate_v4(),
  name text not null,                     -- e.g. "100,000 ETB Package"
  price numeric(12,2) not null check (price >= 0),
  status package_status not null default 'active',
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table package_templates is 'Owner-configurable wholesale package definitions. Editable without code changes.';

create table if not exists package_template_details (
  id uuid primary key default uuid_generate_v4(),
  package_template_id uuid not null references package_templates(id) on delete cascade,
  category_id uuid not null references categories(id) on delete restrict,
  allowed_qty int not null check (allowed_qty > 0),
  unique (package_template_id, category_id)
);

comment on table package_template_details is 'Per-category allowed quantity for a package template, e.g. Crop Tops -> 20.';

-- One wholesale_packages row per package sold. Linked 1:1 to a sales header
-- so revenue reporting (sales table) stays a single source of truth.
create table if not exists wholesale_packages (
  id uuid primary key default uuid_generate_v4(),
  sale_id uuid unique references sales(id) on delete set null,
  package_template_id uuid not null references package_templates(id) on delete restrict,
  customer_id uuid not null references customers(id) on delete restrict,
  branch_id uuid not null references branches(id) on delete restrict,
  cashier_id uuid not null references profiles(id) on delete restrict,
  total_price numeric(12,2) not null check (total_price >= 0), -- snapshot of template price at time of sale
  completion_status wholesale_completion_status not null default 'in_progress',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_wholesale_pkg_branch on wholesale_packages(branch_id);
create index if not exists idx_wholesale_pkg_status on wholesale_packages(completion_status);

-- Items picked into an in-progress or completed wholesale package.
create table if not exists wholesale_package_items (
  id uuid primary key default uuid_generate_v4(),
  wholesale_package_id uuid not null references wholesale_packages(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete restrict,
  category_id uuid not null references categories(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (inventory_item_id) -- an item can only be in one package
);

create index if not exists idx_wpi_package on wholesale_package_items(wholesale_package_id);
create index if not exists idx_wpi_category on wholesale_package_items(wholesale_package_id, category_id);
