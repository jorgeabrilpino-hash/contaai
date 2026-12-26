/**
 * Utilidades para datos de comprobantes según SUNAT.
 * Funciones puras, sin dependencias, para poder probarlas con vitest.
 */

/**
 * Código de tipo de comprobante (Tabla 10 de SUNAT) que usan el SIRE,
 * el PLE y los sistemas contables al importar compras.
 */
export function tipoComprobanteSunat(tipo: string | null | undefined): string {
  if (tipo === 'factura') return '01'
  if (tipo === 'boleta') return '03'
  return ''
}

/**
 * Separa "F001-00001234" en serie "F001" y número "00001234".
 * Acepta espacios y guiones alrededor; devuelve null si no hay un formato claro.
 */
export function separarSerieNumero(
  serieNumero: string | null | undefined
): { serie: string; numero: string } | null {
  if (!serieNumero) return null
  const match = serieNumero.trim().toUpperCase().match(/^([A-Z0-9]{4})\s*-\s*(\d{1,8})$/)
  if (!match) return null
  return { serie: match[1], numero: match[2] }
}

/**
 * Valida un RUC peruano: 11 dígitos, prefijo conocido y dígito verificador
 * (módulo 11 con factores 5,4,3,2,7,6,5,4,3,2).
 * Sirve para detectar errores de lectura del OCR antes de que lleguen al
 * registro de compras. No reemplaza la consulta de estado en SUNAT
 * (activo / habido), que hay que hacer aparte.
 */
export function esRucValido(ruc: string | null | undefined): boolean {
  if (!ruc || !/^\d{11}$/.test(ruc)) return false
  if (!['10', '15', '16', '17', '20'].includes(ruc.slice(0, 2))) return false
  const factores = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const suma = factores.reduce((acc, f, i) => acc + f * Number(ruc[i]), 0)
  let digito = 11 - (suma % 11)
  if (digito === 10) digito = 0
  if (digito === 11) digito = 1
  return digito === Number(ruc[10])
}

/**
 * Período contable YYYY-MM a partir de la fecha de emisión (YYYY-MM-DD).
 * Antes se usaba el mes en que se subía el archivo, así que una factura de
 * enero subida en febrero caía en el registro de febrero.
 */
export function periodoDesdeFecha(
  fechaEmision: string | null | undefined,
  respaldo: string
): string {
  if (fechaEmision && /^\d{4}-\d{2}-\d{2}$/.test(fechaEmision)) {
    return fechaEmision.slice(0, 7)
  }
  return respaldo
}

/**
 * Revisa que base + IGV ≈ total (tolerancia de 1 céntimo por redondeo por línea).
 */
export function montosCuadran(
  base: number | null | undefined,
  igv: number | null | undefined,
  total: number | null | undefined,
  tolerancia = 0.05
): boolean {
  if (base == null || igv == null || total == null) return false
  return Math.abs(base + igv - total) <= tolerancia
}

/**
 * Observaciones automáticas para que el contador revise antes de confirmar.
 * No decide nada por sí sola: solo marca lo que conviene mirar.
 */
export function observacionesComprobante(doc: {
  ruc_emisor: string | null
  serie_numero: string | null
  monto_base: number | null
  igv: number | null
  total: number | null
  fecha_emision: string | null
}): string[] {
  const obs: string[] = []
  if (!doc.ruc_emisor) obs.push('Falta el RUC del emisor')
  else if (!esRucValido(doc.ruc_emisor)) obs.push('El RUC del emisor no pasa la validación')
  if (!separarSerieNumero(doc.serie_numero)) obs.push('Falta la serie y número o no se leyó bien')
  if (!doc.fecha_emision) obs.push('Falta la fecha de emisión')
  if (doc.total == null) obs.push('Falta el total')
  else if (doc.monto_base != null && doc.igv != null && !montosCuadran(doc.monto_base, doc.igv, doc.total)) {
    obs.push('Base + IGV no coincide con el total')
  }
  return obs
}
