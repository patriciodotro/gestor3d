-- Muestras de filamento (lista de las que faltan y las ya impresas)
create table if not exists muestras (
  id uuid primary key default gen_random_uuid(),
  marca text not null default '', material text not null default '', acabado text not null default '', color text not null,
  hecha boolean not null default false, fecha_hecha timestamptz, notas text,
  created_at timestamptz default now(),
  unique (marca, material, acabado, color)
);
alter table muestras enable row level security;
