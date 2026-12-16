-- Marca de cada producto (Wuly o Lenga)
alter table productos add column if not exists marca text;
