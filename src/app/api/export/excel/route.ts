import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import { createClient } from '@/lib/supabase/server'
import {
  ENCABEZADOS_REGISTRO,
  filaRegistro,
  redondear,
  resumenPorCuenta,
  separarPorEstado,
  type DocumentoExport,
} from '@/lib/export/registro-compras'
import { observacionesComprobante } from '@/lib/sunat'

function sanitizeFilename(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase()
}

const FORMATO_MONTO = '#,##0.00'
const FORMATO_FECHA = 'dd/mm/yyyy'

/** Aplica formato de número o fecha a las columnas indicadas (desde la fila 2). */
function formatearColumnas(
  ws: XLSX.WorkSheet,
  filas: number,
  columnasMonto: number[],
  columnasFecha: number[] = []
) {
  for (let r = 1; r <= filas; r++) {
    for (const c of columnasMonto) {
      const celda = ws[XLSX.utils.encode_cell({ r, c })]
      if (celda && celda.t === 'n') celda.z = FORMATO_MONTO
    }
    for (const c of columnasFecha) {
      const celda = ws[XLSX.utils.encode_cell({ r, c })]
      if (celda && celda.t === 'd') celda.z = FORMATO_FECHA
    }
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const supabase = await createClient()

  // 1. Auth
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (!user || authError) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  // 2. Query params
  const { searchParams } = req.nextUrl
  const periodo = searchParams.get('periodo')
  const empresaIdParam = searchParams.get('empresa_id')

  if (!periodo || !/^\d{4}-\d{2}$/.test(periodo)) {
    return NextResponse.json(
      { error: 'Parámetro periodo requerido (formato YYYY-MM)' },
      { status: 400 }
    )
  }

  // 3. Empresa del usuario (RLS + filtro explícito por user_id)
  let empresa: { id: string; nombre: string; ruc: string | null } | null = null

  if (empresaIdParam) {
    const { data } = await supabase
      .from('empresas')
      .select('id, nombre, ruc')
      .eq('id', empresaIdParam)
      .eq('user_id', user.id)
      .single()
    empresa = data
  }

  if (!empresa) {
    const { data } = await supabase
      .from('empresas')
      .select('id, nombre, ruc')
      .eq('user_id', user.id)
      .order('created_at')
      .limit(1)
      .single()
    empresa = data
  }

  if (!empresa) {
    return NextResponse.json({ error: 'No tienes empresas registradas' }, { status: 404 })
  }

  // 4. Documentos del período. Se lee con el cliente del usuario: si RLS
  //    falla, no se filtran datos de otra cuenta.
  //    La extracción con IA ya ocurre al subir; exportar no llama a la IA
  //    (antes lo hacía y podía pasarse del tiempo límite de Vercel).
  const { data: rawDocs, error: docsError } = await supabase
    .from('documentos')
    .select(
      'tipo, serie_numero, periodo, ruc_emisor, razon_social, fecha_emision, monto_base, igv, total, moneda, cuenta_pcge, nombre_cuenta, es_deducible, estado'
    )
    .eq('empresa_id', empresa.id)
    .eq('periodo', periodo)
    .order('fecha_emision')

  if (docsError) {
    return NextResponse.json({ error: 'Error al obtener documentos' }, { status: 500 })
  }

  const docs = (rawDocs ?? []) as DocumentoExport[]
  const { confirmados, pendientes } = separarPorEstado(docs)

  // 5. Workbook
  const wb = XLSX.utils.book_new()

  // ── Hoja 1: Registro de Compras (solo confirmados) ──────────────────────
  const filas = confirmados.map(filaRegistro)
  const ws1 = XLSX.utils.aoa_to_sheet([[...ENCABEZADOS_REGISTRO], ...filas], { cellDates: true })
  formatearColumnas(ws1, filas.length, [8, 9, 10], [1])
  ws1['!cols'] = [
    { wch: 9 }, { wch: 12 }, { wch: 8 }, { wch: 7 }, { wch: 10 }, { wch: 13 },
    { wch: 32 }, { wch: 7 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 11 },
    { wch: 32 }, { wch: 11 }, { wch: 40 },
  ]
  XLSX.utils.book_append_sheet(wb, ws1, 'Registro de Compras')

  // ── Hoja 2: Resumen por cuenta (solo confirmados) ──────────────────────
  const resumen = resumenPorCuenta(confirmados)
  const totalBase = redondear(confirmados.reduce((s, d) => s + (d.monto_base ?? 0), 0))
  const totalIGV = redondear(confirmados.reduce((s, d) => s + (d.igv ?? 0), 0))
  const totalTotal = redondear(confirmados.reduce((s, d) => s + (d.total ?? 0), 0))

  const filasResumen: (string | number)[][] = resumen.map((r) => [
    r.cuenta, r.nombre, r.documentos, redondear(r.base), redondear(r.igv), redondear(r.total),
  ])
  filasResumen.push(['TOTAL', '', confirmados.length, totalBase, totalIGV, totalTotal])
  const ws2 = XLSX.utils.aoa_to_sheet([
    ['Cuenta PCGE', 'Nombre cuenta', 'N° docs', 'Base imponible', 'IGV', 'Total'],
    ...filasResumen,
  ])
  formatearColumnas(ws2, filasResumen.length, [3, 4, 5])
  ws2['!cols'] = [{ wch: 12 }, { wch: 40 }, { wch: 8 }, { wch: 15 }, { wch: 13 }, { wch: 13 }]
  XLSX.utils.book_append_sheet(wb, ws2, 'Resumen por cuenta')

  // ── Hoja 3: Pendientes de revisión (no entran al registro) ─────────────
  const filasPendientes = pendientes.map((d) => [
    d.fecha_emision ?? '',
    d.serie_numero ?? '',
    d.ruc_emisor ?? '',
    d.razon_social ?? '',
    d.total ?? 0,
    d.estado ?? '',
    observacionesComprobante(d).join('; '),
  ])
  const ws3 = XLSX.utils.aoa_to_sheet([
    ['Fecha emisión', 'Serie-Número', 'RUC proveedor', 'Razón social', 'Total', 'Estado', 'Qué revisar'],
    ...filasPendientes,
  ])
  formatearColumnas(ws3, filasPendientes.length, [4])
  ws3['!cols'] = [{ wch: 12 }, { wch: 15 }, { wch: 13 }, { wch: 32 }, { wch: 12 }, { wch: 11 }, { wch: 45 }]
  XLSX.utils.book_append_sheet(wb, ws3, 'Pendientes')

  // ── Hoja 4: Información ────────────────────────────────────────────────
  const ws4 = XLSX.utils.aoa_to_sheet(
    [
      ['Campo', 'Valor'],
      ['Empresa', empresa.nombre],
      ['RUC', empresa.ruc ?? '—'],
      ['Período', periodo],
      ['Comprobantes confirmados', confirmados.length],
      ['Comprobantes pendientes (no incluidos)', pendientes.length],
      ['Base imponible (S/)', totalBase],
      ['IGV (S/)', totalIGV],
      ['Total (S/)', totalTotal],
      ['Generado por', 'ContaAI'],
      ['Fecha de generación', new Date()],
      [
        'Nota',
        'Sugerencias de IA revisadas por el contador. Cruzar con la propuesta del SIRE (RCE) antes de declarar.',
      ],
    ],
    { cellDates: true }
  )
  for (const ref of ['B7', 'B8', 'B9']) if (ws4[ref]) ws4[ref].z = FORMATO_MONTO
  if (ws4['B11']) ws4['B11'].z = FORMATO_FECHA
  ws4['!cols'] = [{ wch: 38 }, { wch: 60 }]
  XLSX.utils.book_append_sheet(wb, ws4, 'Información')

  // 6. Responder
  const uint8 = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as Uint8Array
  const blob = new Blob([uint8.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })

  const filename = `contaai-${sanitizeFilename(empresa.nombre)}-${periodo}.xlsx`

  return new NextResponse(blob, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
