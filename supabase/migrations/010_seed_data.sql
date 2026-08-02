-- ============================================================
-- 010: Seed Data
-- ============================================================

insert into branches (name, type, address) values
  ('Retail Store', 'retail', 'Branch 1'),
  ('Wholesale Store', 'wholesale', 'Branch 2')
on conflict do nothing;

insert into categories (name) values
  ('Crop Tops'), ('Shirts'), ('Skirts'), ('Dresses'), ('Pants'),
  ('Jackets'), ('Shoes'), ('Bags'), ('Accessories')
on conflict (name) do nothing;

insert into settings (key, value) values
  ('business_name', '"PSD Thrift & Wholesale"'),
  ('currency', '"ETB"')
on conflict (key) do nothing;

-- Example package templates (Owner can edit/add more via Settings UI)
do $$
declare
  tmpl_50k uuid;
  tmpl_100k uuid;
  cat record;
begin
  insert into package_templates (name, price, status) values ('50,000 ETB Package', 50000, 'active')
    returning id into tmpl_50k;
  insert into package_templates (name, price, status) values ('100,000 ETB Package', 100000, 'active')
    returning id into tmpl_100k;

  for cat in select id from categories where name in ('Crop Tops','Shirts','Skirts','Dresses','Pants')
  loop
    insert into package_template_details (package_template_id, category_id, allowed_qty)
      values (tmpl_50k, cat.id, 10);
    insert into package_template_details (package_template_id, category_id, allowed_qty)
      values (tmpl_100k, cat.id, 20);
  end loop;
end $$;
