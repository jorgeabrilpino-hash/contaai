-- ContaAI — datos que el Registro de Compras necesita y que no se guardaban
--
-- 1. serie_numero: la IA ya lo extraía (ej. F001-00001234) pero no se guardaba,
--    así que el Excel no permitía cruzar cada comprobante con el SIRE ni
--    importarlo al sistema contable.
-- 2. moneda: el registro de compras distingue soles y dólares.
-- 3. observaciones: qué revisar antes de confirmar (RUC inválido, montos que
--    no cuadran, falta serie...).
-- 4. Evita registrar dos veces el mismo comprobante de un proveedor.
--
-- Aplica esta migración ANTES de desplegar el código de la rama
-- mejora/registro-compras-sire: el upload ya escribe estas columnas.

alter table public.documentos add column if not exists serie_numero  varchar(20);
alter table public.documentos add column if not exists moneda        varchar(3) not null default 'PEN';
alter table public.documentos add column if not exists observaciones text;

create unique index if not exists documentos_comprobante_unico
  on public.documentos (empresa_id, ruc_emisor, serie_numero)
  where ruc_emisor is not null and serie_numero is not null;

-- Si la base original no tenía el trigger de Telegram ni RLS en profiles y
-- upload_tokens, revisa la migración 20261226000001 y copia esas partes.
