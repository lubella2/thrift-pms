-- ============================================================
-- 009: Row Level Security
-- Rules implemented:
--   - Everyone authenticated can read reference/shared data.
--   - Cashiers: can create sales/reservations, read inventory/customers,
--     cannot delete anything, cannot touch settings/templates/users.
--   - Managers: full CRUD on operational tables (inventory, customers,
--     reservations, transfers), read-only on settings/user accounts.
--   - Owner: full access to everything.
-- ============================================================

alter table branches enable row level security;
alter table profiles enable row level security;
alter table categories enable row level security;
alter table inventory_items enable row level security;
alter table customers enable row level security;
alter table sales enable row level security;
alter table sale_items enable row level security;
alter table package_templates enable row level security;
alter table package_template_details enable row level security;
alter table wholesale_packages enable row level security;
alter table wholesale_package_items enable row level security;
alter table reservations enable row level security;
alter table reservation_items enable row level security;
alter table transfers enable row level security;
alter table transfer_items enable row level security;
alter table audit_logs enable row level security;
alter table notifications enable row level security;
alter table settings enable row level security;

-- ---------- branches ----------
create policy "branches_select_all" on branches for select to authenticated using (true);
create policy "branches_write_owner_manager" on branches for all to authenticated
  using (is_owner_or_manager()) with check (is_owner_or_manager());

-- ---------- profiles ----------
create policy "profiles_select_all" on profiles for select to authenticated using (true);
create policy "profiles_update_self" on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles_write_owner" on profiles for all to authenticated
  using (current_role_name() = 'owner') with check (current_role_name() = 'owner');

-- ---------- categories ----------
create policy "categories_select_all" on categories for select to authenticated using (true);
create policy "categories_write_owner_manager" on categories for all to authenticated
  using (is_owner_or_manager()) with check (is_owner_or_manager());

-- ---------- inventory_items ----------
create policy "inventory_select_all" on inventory_items for select to authenticated using (true);
create policy "inventory_insert_owner_manager" on inventory_items for insert to authenticated
  with check (is_owner_or_manager());
create policy "inventory_update_owner_manager" on inventory_items for update to authenticated
  using (is_owner_or_manager()) with check (is_owner_or_manager());
create policy "inventory_delete_owner_manager" on inventory_items for delete to authenticated
  using (is_owner_or_manager());
-- Cashiers may update status only (handled by triggers on sale/reservation),
-- so no separate cashier UPDATE policy is granted directly on this table.

-- ---------- customers ----------
create policy "customers_select_all" on customers for select to authenticated using (true);
create policy "customers_insert_all" on customers for insert to authenticated with check (true);
create policy "customers_update_all" on customers for update to authenticated using (true) with check (true);
create policy "customers_delete_owner_manager" on customers for delete to authenticated
  using (is_owner_or_manager());

-- ---------- sales & sale_items ----------
create policy "sales_select_all" on sales for select to authenticated using (true);
create policy "sales_insert_all" on sales for insert to authenticated with check (cashier_id = auth.uid());
create policy "sales_void_owner_manager" on sales for update to authenticated
  using (is_owner_or_manager()) with check (is_owner_or_manager());
create policy "sales_delete_owner" on sales for delete to authenticated
  using (current_role_name() = 'owner');

create policy "sale_items_select_all" on sale_items for select to authenticated using (true);
create policy "sale_items_insert_all" on sale_items for insert to authenticated with check (true);
create policy "sale_items_delete_owner_manager" on sale_items for delete to authenticated
  using (is_owner_or_manager());

-- ---------- package_templates & details (Owner-managed) ----------
create policy "package_templates_select_all" on package_templates for select to authenticated using (true);
create policy "package_templates_write_owner" on package_templates for all to authenticated
  using (current_role_name() = 'owner') with check (current_role_name() = 'owner');

create policy "package_template_details_select_all" on package_template_details for select to authenticated using (true);
create policy "package_template_details_write_owner" on package_template_details for all to authenticated
  using (current_role_name() = 'owner') with check (current_role_name() = 'owner');

-- ---------- wholesale packages ----------
create policy "wholesale_packages_select_all" on wholesale_packages for select to authenticated using (true);
create policy "wholesale_packages_insert_all" on wholesale_packages for insert to authenticated
  with check (cashier_id = auth.uid());
create policy "wholesale_packages_update_owner_manager" on wholesale_packages for update to authenticated
  using (is_owner_or_manager()) with check (is_owner_or_manager());
create policy "wholesale_packages_delete_owner" on wholesale_packages for delete to authenticated
  using (current_role_name() = 'owner');

create policy "wholesale_package_items_select_all" on wholesale_package_items for select to authenticated using (true);
create policy "wholesale_package_items_insert_all" on wholesale_package_items for insert to authenticated with check (true);
create policy "wholesale_package_items_delete_owner_manager" on wholesale_package_items for delete to authenticated
  using (is_owner_or_manager());

-- ---------- reservations ----------
create policy "reservations_select_all" on reservations for select to authenticated using (true);
create policy "reservations_insert_all" on reservations for insert to authenticated
  with check (reserved_by = auth.uid());
create policy "reservations_update_all" on reservations for update to authenticated using (true) with check (true);
create policy "reservations_delete_owner_manager" on reservations for delete to authenticated
  using (is_owner_or_manager());

create policy "reservation_items_select_all" on reservation_items for select to authenticated using (true);
create policy "reservation_items_insert_all" on reservation_items for insert to authenticated with check (true);
create policy "reservation_items_delete_owner_manager" on reservation_items for delete to authenticated
  using (is_owner_or_manager());

-- ---------- transfers (Manager & Owner only) ----------
create policy "transfers_select_all" on transfers for select to authenticated using (true);
create policy "transfers_write_owner_manager" on transfers for all to authenticated
  using (is_owner_or_manager()) with check (is_owner_or_manager());

create policy "transfer_items_select_all" on transfer_items for select to authenticated using (true);
create policy "transfer_items_write_owner_manager" on transfer_items for all to authenticated
  using (is_owner_or_manager()) with check (is_owner_or_manager());

-- ---------- audit logs (read: owner/manager, write: system/authenticated insert only) ----------
create policy "audit_logs_select_owner_manager" on audit_logs for select to authenticated
  using (is_owner_or_manager());
create policy "audit_logs_insert_all" on audit_logs for insert to authenticated with check (true);

-- ---------- notifications ----------
create policy "notifications_select_all" on notifications for select to authenticated using (true);
create policy "notifications_update_all" on notifications for update to authenticated using (true) with check (true);

-- ---------- settings (Owner only) ----------
create policy "settings_select_all" on settings for select to authenticated using (true);
create policy "settings_write_owner" on settings for all to authenticated
  using (current_role_name() = 'owner') with check (current_role_name() = 'owner');
