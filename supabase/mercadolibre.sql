-- =============================================
-- GESTOR 3D - Tablas de Mercado Libre
-- Ejecutar una sola vez en: Supabase -> SQL Editor -> New query
-- =============================================

-- Credenciales de Mercado Libre (una sola fila).
-- RLS activado y SIN politicas: solo el servidor (service role) puede leerla.
create table if not exists ml_tokens (
  id int primary key default 1,
  user_id bigint not null,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  updated_at timestamptz default now(),
  constraint ml_tokens_una_fila check (id = 1)
);
alter table ml_tokens enable row level security;

-- Checklist de armado y etiquetado (que envio ya se etiqueto).
create table if not exists ml_etiquetado (
  shipment_id bigint primary key,
  etiquetado boolean not null default false,
  updated_at timestamptz default now()
);
alter table ml_etiquetado enable row level security;

-- Ventas por mes ya traidas de Mercado Libre (cache privada)
create table if not exists ml_mes (mes text primary key, data jsonb not null, updated_at timestamptz default now());
alter table ml_mes enable row level security;
