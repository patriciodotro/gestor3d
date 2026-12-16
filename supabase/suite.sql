-- Produccion: tres stocks y minimo por producto
alter table productos add column if not exists stock_listo integer default 0;
alter table productos add column if not exists stock_empacado integer default 0;
alter table productos add column if not exists stock_full integer default 0;
alter table productos add column if not exists stock_minimo integer default 0;
-- Proveedor de cada insumo (lista de compras)
alter table insumos add column if not exists proveedor text;
-- Configuraciones del gestor (privada: solo desde /api con service role)
create table if not exists app_config (id text primary key, data jsonb not null, updated_at timestamptz default now());
alter table app_config enable row level security;
-- Pedidos de otros canales (datos de clientes: privada)
create table if not exists pedidos (
  id uuid primary key default gen_random_uuid(),
  cliente text not null, canal text, detalle text,
  total numeric, sena numeric, fecha_entrega date,
  estado text default 'Nuevo', notas text,
  created_at timestamptz default now()
);
alter table pedidos enable row level security;
-- Vinculo publicacion de ML -> producto (para costo y stock)
create table if not exists ml_vinculos (item_id text primary key, producto_id text, unidades numeric default 1);
alter table ml_vinculos enable row level security;
