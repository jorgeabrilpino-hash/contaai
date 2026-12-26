# ContaAI

Asistente de compras para contadores peruanos: lee los comprobantes que mandan
sus clientes, sugiere la cuenta del PCGE y si el gasto es deducible, marca lo
que hay que revisar, y entrega un Registro de Compras listo para cruzar con el
SIRE de SUNAT e importar al sistema contable.

> Estado: prototipo funcional (Gemma 4 Challenge, jun 2026). No es un software
> contable completo ni presenta nada a SUNAT. Las sugerencias de la IA siempre
> las confirma un contador.

## El problema

Un contador independiente lleva de 10 a 50 empresas. Cada mes recibe fotos y
PDF de comprobantes por WhatsApp, revisa cuáles son aceptables para el rubro de
cada empresa, les asigna una cuenta del PCGE y los registra antes de la fecha
límite según el último dígito del RUC. SUNAT ya conoce los comprobantes
electrónicos (el SIRE propone el Registro de Compras), pero **no decide qué
compras son del negocio ni en qué cuenta van**: eso sigue siendo trabajo manual.

Más detalle, con lo que contó el contador entrevistado y lo que exige SUNAT, en
[docs/PRODUCTO.md](docs/PRODUCTO.md).

## Qué hace hoy

| Función | Estado |
|---|---|
| Multiempresa con aislamiento por RLS | ✅ |
| Subir foto del comprobante → extracción con Gemma 4 (RUC, serie, montos, fecha) | ✅ |
| Sugerencia de cuenta PCGE 2019 y deducibilidad según rubro y régimen | ✅ |
| Observaciones automáticas (RUC inválido, base + IGV ≠ total, falta serie) | ✅ |
| Cola de revisión: nada entra al registro sin confirmación | ✅ |
| Excel: Registro de Compras (solo confirmados), resumen por cuenta, pendientes | ✅ |
| Enlace de 15 min para que el cliente suba fotos sin cuenta | ✅ |
| Bot de Telegram: preguntas en lenguaje natural y notas de voz | ✅ |
| PDF y XML de comprobantes electrónicos | ⏳ |
| Cruce con la propuesta del SIRE (RCE) | ⏳ ver roadmap |

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Supabase (Postgres, Auth,
Storage, RLS) · OpenRouter (Gemma 4, con modelos de respaldo) · Groq Whisper ·
Telegram Bot API (webhooks) · SheetJS · Vercel.

## Correr en local

```bash
cp .env.example .env.local   # completa las variables
npm install
npm run dev                  # http://localhost:3000
npm test                     # tests de lógica (vitest)
```

### Base de datos

Las migraciones están en `supabase/migrations/`:

- `20261226000001_esquema_inicial.sql`: tablas, RLS, trigger de Telegram y
  bucket privado `documentos`. Úsala para una base nueva.
- `20261226000002_registro_compras.sql`: serie-número, moneda, observaciones y
  bloqueo de duplicados. **Aplícala antes de desplegar** si ya tienes la base.

```bash
supabase link --project-ref <tu-proyecto>
supabase db push
```

### Telegram

Tras desplegar, abre una vez `GET /api/telegram/webhook` para registrar el
webhook con `TELEGRAM_WEBHOOK_SECRET`.

## Estructura

```
src/
  app/(dashboard)/     páginas del contador (empresas, documentos, reportes, exportar, config)
  app/api/             rutas: documentos, exportar Excel, Telegram, tokens de subida
  app/upload/[token]/  subida pública con enlace temporal
  lib/gemma.ts         llamadas al modelo (extracción, clasificación, chat)
  lib/pcge.ts          catálogo PCGE 2019 y traducción de códigos antiguos
  lib/sunat.ts         RUC, serie-número, tipo de comprobante, período
  lib/export/          armado del Registro de Compras
supabase/migrations/   esquema versionado
docs/                  producto, SDD, BDD, TDD, pendientes
```

## Seguridad

- RLS en todas las tablas; las rutas con service role validan pertenencia.
- El navegador no puede escribir un `telegram_id`: lo vincula solo el servidor.
- Los comprobantes van a un bucket privado.
- Nunca subas `.env*` al repositorio.
