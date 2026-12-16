-- Conexion de solo lectura con la nube de Bambu Lab (token privado, sin politicas publicas)
create table if not exists bambu_tokens (
  id int primary key default 1 check (id = 1),
  access_token text not null, refresh_token text, expires_at timestamptz,
  cache jsonb, cache_at timestamptz, updated_at timestamptz default now()
);
alter table bambu_tokens enable row level security;
alter table bambu_tokens add column if not exists historial jsonb;
alter table impresoras add column if not exists bambu_dev_id text;
