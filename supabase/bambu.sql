-- Conexion de solo lectura con la nube de Bambu Lab (token privado, sin politicas publicas)
create table if not exists bambu_tokens (
  id int primary key default 1 check (id = 1),
  access_token text not null, refresh_token text, expires_at timestamptz,
  cache jsonb, cache_at timestamptz, updated_at timestamptz default now()
);
alter table bambu_tokens enable row level security;
alter table bambu_tokens add column if not exists historial jsonb;
alter table impresoras add column if not exists bambu_dev_id text;

-- Mantenimiento: intervalo por impresora, horas base y registro de cada mantenimiento
alter table impresoras add column if not exists intervalo_mantenimiento numeric default 250;
alter table impresoras add column if not exists horas_base_fecha timestamptz;
update impresoras set horas_base_fecha = now() where horas_base_fecha is null;
create table if not exists mantenimientos (
  id uuid primary key default gen_random_uuid(),
  impresora_id text not null, fecha timestamptz not null default now(), notas text,
  created_at timestamptz default now()
);
alter table mantenimientos enable row level security;
