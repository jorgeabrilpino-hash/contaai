/**
 * Arma las filas del Excel de Registro de Compras.
 *
 * Es una función pura (sin Supabase ni XLSX) para poder probarla.
 *
 * Qué corrige frente a la versión anterior:
 * - Solo los comprobantes CONFIRMADOS van al registro. Los pendientes salen en
 *   una hoja aparte, en vez de mezclarse con los totales.
 * - Incluye tipo de comprobante con código SUNAT (01/03), serie y número,
 *   que el contador necesita para cruzar con el SIRE y para importar a su
 *   sistema contable. Antes se extraían con la IA pero no se guardaban.
 * - Fechas como fecha real (no texto) y montos como número.
 * - Cuentas PCGE normalizadas al PCGE 2019.
 */
import { findPCGE, normalizarCuentaPCGE } from '../pcge'
import { observacionesComprobante, separarSerieNumero, tipoComprobanteSunat } from '../sunat'

export type DocumentoExport = {
  tipo: string | null
  serie_numero: string | null
  periodo: string | null
  ruc_emisor: string | null
  razon_social: string | null
  fecha_emision: string | null
  monto_base: number | null
  igv: number | null
  total: number | null
  moneda: string | null
  cuenta_pcge: string | null
  nombre_cuenta: string | null
  es_deducible: boolean | null
  estado: string | null
}

export const ENCABEZADOS_REGISTRO = [
  'Período',
  'Fecha emisión',
  'Tipo CP',
  'Serie',
  'Número',
  'RUC proveedor',
  'Razón social',
  'Moneda',
  'Base imponible',
  'IGV',
  'Total',
  'Cuenta PCGE',
  'Nombre cuenta',
  'Deducible',
  'Observaciones',
] as const

export type FilaRegistro = (string | number | Date | null)[]

/** Convierte 'YYYY-MM-DD' en Date (mediodía UTC para que no cambie de día). */
export function fechaComoDate(fecha: string | null | undefined): Date | null {
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null
  const [y, m, d] = fecha.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12))
}

function textoDeducible(valor: boolean | null): string {
  if (valor === true) return 'Sí'
  if (valor === false) return 'No'
  return 'Por revisar'
}

export function filaRegistro(doc: DocumentoExport): FilaRegistro {
  const sn = separarSerieNumero(doc.serie_numero)
  const cuenta = normalizarCuentaPCGE(doc.cuenta_pcge)
  const nombreCuenta = cuenta ? findPCGE(cuenta)?.nombre ?? doc.nombre_cuenta : doc.nombre_cuenta
  const obs = observacionesComprobante(doc)
  if (doc.cuenta_pcge && !cuenta) obs.push(`Cuenta ${doc.cuenta_pcge} no reconocida en el PCGE`)

  return [
    doc.periodo ?? '',
    fechaComoDate(doc.fecha_emision),
    tipoComprobanteSunat(doc.tipo),
    sn?.serie ?? '',
    sn?.numero ?? '',
    doc.ruc_emisor ?? '',
    doc.razon_social ?? '',
    doc.moneda ?? 'PEN',
    doc.monto_base ?? 0,
    doc.igv ?? 0,
    doc.total ?? 0,
    cuenta ?? doc.cuenta_pcge ?? '',
    nombreCuenta ?? '',
    textoDeducible(doc.es_deducible),
    obs.join('; '),
  ]
}

export type ResumenCuenta = {
  cuenta: string
  nombre: string
  documentos: number
  base: number
  igv: number
  total: number
}

export function resumenPorCuenta(docs: DocumentoExport[]): ResumenCuenta[] {
  const mapa = new Map<string, ResumenCuenta>()
  for (const doc of docs) {
    const cuenta = normalizarCuentaPCGE(doc.cuenta_pcge) ?? doc.cuenta_pcge ?? 'sin-clasificar'
    const actual = mapa.get(cuenta) ?? {
      cuenta,
      nombre: findPCGE(cuenta)?.nombre ?? doc.nombre_cuenta ?? '',
      documentos: 0,
      base: 0,
      igv: 0,
      total: 0,
    }
    actual.documentos += 1
    actual.base += doc.monto_base ?? 0
    actual.igv += doc.igv ?? 0
    actual.total += doc.total ?? 0
    mapa.set(cuenta, actual)
  }
  return [...mapa.values()].sort((a, b) => a.cuenta.localeCompare(b.cuenta))
}

export function redondear(valor: number): number {
  return Math.round(valor * 100) / 100
}

/**
 * Separa confirmados (van al registro) de pendientes (se listan aparte).
 */
export function separarPorEstado<T extends { estado: string | null }>(docs: T[]) {
  return {
    confirmados: docs.filter((d) => d.estado === 'confirmado'),
    pendientes: docs.filter((d) => d.estado !== 'confirmado'),
  }
}
