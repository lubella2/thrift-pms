-- ============================================================
-- 008: Functions & Triggers
-- Business rules that must hold no matter which client writes
-- the data (never trust the frontend alone for these).
-- ============================================================

-- ---------- updated_at helper ----------
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['branches','profiles','inventory_items','customers','package_templates','reservations']
  loop
    execute format('drop trigger if exists trg_%s_updated_at on %I;', t, t);
    execute format('create trigger trg_%s_updated_at before update on %I for each row execute function set_updated_at();', t, t);
  end loop;
end $$;

-- ---------- auth.users -> profiles ----------
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email), 'cashier')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- role helpers (used by RLS policies) ----------
create or replace function current_role_name()
returns user_role language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid();
$$;

create or replace function is_owner_or_manager()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('owner','manager') from profiles where id = auth.uid()), false);
$$;

create or replace function current_branch_id()
returns uuid language sql stable security definer set search_path = public as $$
  select branch_id from profiles where id = auth.uid();
$$;

-- ---------- Item status sync: retail sale ----------
create or replace function on_sale_item_insert()
returns trigger language plpgsql as $$
begin
  update inventory_items
  set status = 'sold'
  where id = new.inventory_item_id
    and status <> 'sold';

  if not found then
    -- status was already 'sold' or item missing -> block double sale
    if exists (select 1 from inventory_items where id = new.inventory_item_id and status = 'sold') then
      raise exception 'Item % is already sold', new.inventory_item_id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sale_item_insert on sale_items;
create trigger trg_sale_item_insert
  before insert on sale_items
  for each row execute function on_sale_item_insert();

-- prevent selling reserved (by someone else / still active) or already-sold items
create or replace function guard_sale_item_status()
returns trigger language plpgsql as $$
declare cur_status item_status;
begin
  select status into cur_status from inventory_items where id = new.inventory_item_id;
  if cur_status = 'sold' then
    raise exception 'Item already sold';
  end if;
  if cur_status = 'reserved' then
    raise exception 'Item is reserved; cancel or complete the reservation first';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_sale_item on sale_items;
create trigger trg_guard_sale_item
  before insert on sale_items
  for each row execute function guard_sale_item_status();

-- ---------- Wholesale package: enforce per-category quota, sync item status ----------
create or replace function guard_wholesale_package_item()
returns trigger language plpgsql as $$
declare
  allowed int;
  taken int;
  item_status_now item_status;
  tmpl_id uuid;
begin
  select package_template_id into tmpl_id from wholesale_packages where id = new.wholesale_package_id;

  select allowed_qty into allowed
  from package_template_details
  where package_template_id = tmpl_id and category_id = new.category_id;

  if allowed is null then
    raise exception 'This package template does not include the selected category';
  end if;

  select count(*) into taken
  from wholesale_package_items
  where wholesale_package_id = new.wholesale_package_id and category_id = new.category_id;

  if taken >= allowed then
    raise exception 'Category limit reached (% / %) for this package', taken, allowed;
  end if;

  select status into item_status_now from inventory_items where id = new.inventory_item_id;
  if item_status_now = 'sold' then
    raise exception 'Item already sold';
  elsif item_status_now = 'reserved' then
    raise exception 'Item is reserved';
  end if;

  update inventory_items set status = 'sold' where id = new.inventory_item_id;
  return new;
end;
$$;

drop trigger if exists trg_wholesale_pkg_item on wholesale_package_items;
create trigger trg_wholesale_pkg_item
  before insert on wholesale_package_items
  for each row execute function guard_wholesale_package_item();

-- Auto-complete a wholesale package once every category quota is filled
create or replace function check_wholesale_package_completion()
returns trigger language plpgsql as $$
declare
  total_required int;
  total_taken int;
  pkg_id uuid;
begin
  pkg_id := new.wholesale_package_id;

  select coalesce(sum(ptd.allowed_qty), 0) into total_required
  from wholesale_packages wp
  join package_template_details ptd on ptd.package_template_id = wp.package_template_id
  where wp.id = pkg_id;

  select count(*) into total_taken from wholesale_package_items where wholesale_package_id = pkg_id;

  if total_taken >= total_required then
    update wholesale_packages
    set completion_status = 'completed', completed_at = now()
    where id = pkg_id and completion_status <> 'completed';

    insert into notifications (type, message, branch_id, related_entity_type, related_entity_id)
    select 'package_completed',
           'Wholesale package completed for ' || c.name,
           wp.branch_id, 'wholesale_packages', wp.id
    from wholesale_packages wp join customers c on c.id = wp.customer_id
    where wp.id = pkg_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_wholesale_pkg_complete on wholesale_package_items;
create trigger trg_wholesale_pkg_complete
  after insert on wholesale_package_items
  for each row execute function check_wholesale_package_completion();

-- ---------- Reservations: mark item reserved, and release on cancel/expire/complete ----------
create or replace function guard_reservation_item()
returns trigger language plpgsql as $$
declare item_status_now item_status;
begin
  select status into item_status_now from inventory_items where id = new.inventory_item_id;
  if item_status_now <> 'available' then
    raise exception 'Item is not available to reserve (status: %)', item_status_now;
  end if;
  update inventory_items set status = 'reserved' where id = new.inventory_item_id;
  return new;
end;
$$;

drop trigger if exists trg_reservation_item on reservation_items;
create trigger trg_reservation_item
  before insert on reservation_items
  for each row execute function guard_reservation_item();

create or replace function on_reservation_status_change()
returns trigger language plpgsql as $$
begin
  if new.status in ('cancelled','expired') and old.status = 'active' then
    update inventory_items
    set status = 'available'
    where id in (select inventory_item_id from reservation_items where reservation_id = new.id)
      and status = 'reserved';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_reservation_status on reservations;
create trigger trg_reservation_status
  after update of status on reservations
  for each row execute function on_reservation_status_change();

-- Utility: run periodically (pg_cron or app cron) to expire reservations
create or replace function expire_overdue_reservations()
returns void language sql as $$
  update reservations set status = 'expired'
  where status = 'active' and expiration_date < now();
$$;

-- ---------- Transfers: move items between branches ----------
create or replace function guard_transfer_item()
returns trigger language plpgsql as $$
declare item_branch uuid; item_status_now item_status; src uuid;
begin
  select branch_id, status into item_branch, item_status_now from inventory_items where id = new.inventory_item_id;
  select source_branch_id into src from transfers where id = new.transfer_id;

  if item_status_now <> 'available' then
    raise exception 'Only available items can be transferred';
  end if;
  if item_branch <> src then
    raise exception 'Item does not belong to the transfer''s source branch';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_transfer_item on transfer_items;
create trigger trg_transfer_item
  before insert on transfer_items
  for each row execute function guard_transfer_item();

create or replace function on_transfer_completed()
returns trigger language plpgsql as $$
begin
  if new.status = 'completed' and old.status <> 'completed' then
    update inventory_items
    set branch_id = new.destination_branch_id
    where id in (select inventory_item_id from transfer_items where transfer_id = new.id);

    new.completed_at = now();

    insert into notifications (type, message, branch_id)
    values ('transfer_completed', 'Transfer completed to destination branch', new.destination_branch_id);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_transfer_completed on transfers;
create trigger trg_transfer_completed
  before update of status on transfers
  for each row execute function on_transfer_completed();

-- ---------- Low stock notification (per category per branch) ----------
create or replace function check_low_stock()
returns trigger language plpgsql as $$
declare available_count int;
begin
  select count(*) into available_count
  from inventory_items
  where category_id = coalesce(new.category_id, old.category_id)
    and branch_id = coalesce(new.branch_id, old.branch_id)
    and status = 'available';

  if available_count <= 5 then
    insert into notifications (type, message, branch_id, related_entity_type, related_entity_id)
    values ('low_inventory',
            'Low stock: category running low at branch',
            coalesce(new.branch_id, old.branch_id),
            'categories', coalesce(new.category_id, old.category_id));
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_low_stock on inventory_items;
create trigger trg_low_stock
  after update of status on inventory_items
  for each row execute function check_low_stock();

-- ---------- Sales total auto-calc for retail ----------
create or replace function recalc_sale_total()
returns trigger language plpgsql as $$
begin
  update sales set total_amount = (
    select coalesce(sum(price_at_sale), 0) from sale_items where sale_id = coalesce(new.sale_id, old.sale_id)
  )
  where id = coalesce(new.sale_id, old.sale_id);
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_recalc_sale_total on sale_items;
create trigger trg_recalc_sale_total
  after insert or delete on sale_items
  for each row execute function recalc_sale_total();
