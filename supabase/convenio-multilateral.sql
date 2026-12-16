-- Convenio Multilateral dentro del gestor: datos de la herramienta (config y periodos)
create table if not exists cm_docs (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);
alter table cm_docs enable row level security;

