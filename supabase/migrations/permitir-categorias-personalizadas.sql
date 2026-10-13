-- Pegar y ejecutar en Supabase Dashboard -> SQL Editor.
-- Quita la lista fija de categorías para permitir las creadas desde administración.
alter table products drop constraint if exists products_category_check;
alter table products add constraint products_category_check check (length(trim(category)) > 0);
