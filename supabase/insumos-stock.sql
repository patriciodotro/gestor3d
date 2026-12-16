-- Stock de insumos y empaque (columnas opcionales: vacio = no se controla)
alter table insumos add column if not exists stock numeric;
alter table insumos add column if not exists stock_minimo numeric;
