import { describe, expect, it } from 'vitest'
import {
  ENCABEZADOS_REGISTRO,
  fechaComoDate,
  filaRegistro,
  resumenPorCuenta,
  separarPorEstado,
  type DocumentoExport,
} from '../export/registro-compras'

const base: DocumentoExport = {
  tipo: 'factura',
  serie_numero: 'F001-00001234',
  periodo: '2026-01',
  ruc_emisor: '20131312955',
  razon_social: 'PROVEEDOR SAC',
  fecha_emision: '2026-01-15',
  monto_base: 100,
  igv: 18,
  total: 118,
  moneda: 'PEN',
  cuenta_pcge: '63.5',
  nombre_cuenta: 'Servicios públicos',
  es_deducible: true,
  estado: 'confirmado',
}

describe('filaRegistro', () => {
  it('tiene una celda por encabezado', () => {
    expect(filaRegistro(base)).toHaveLength(ENCABEZADOS_REGISTRO.length)
  })
  it('incluye código SUNAT, serie y número separados, y fecha como Date', () => {
    const fila = filaRegistro(base)
    expect(fila[1]).toBeInstanceOf(Date)
    expect(fila[2]).toBe('01')
    expect(fila[3]).toBe('F001')
    expect(fila[4]).toBe('00001234')
  })
  it('normaliza la cuenta antigua al PCGE 2019', () => {
    const fila = filaRegistro(base)
    expect(fila[11]).toBe('636')
    expect(fila[12]).toBe('Servicios básicos')
  })
  it('marca deducible sin decidir como "Por revisar", no como "No"', () => {
    expect(filaRegistro({ ...base, es_deducible: null })[13]).toBe('Por revisar')
  })
  it('montos como número', () => {
    const fila = filaRegistro(base)
    expect(typeof fila[8]).toBe('number')
    expect(fila[10]).toBe(118)
  })
})

describe('separarPorEstado', () => {
  it('solo los confirmados van al registro', () => {
    const { confirmados, pendientes } = separarPorEstado([
      base,
      { ...base, estado: 'pendiente' },
      { ...base, estado: 'revisado' },
    ])
    expect(confirmados).toHaveLength(1)
    expect(pendientes).toHaveLength(2)
  })
})

describe('resumenPorCuenta', () => {
  it('agrupa códigos antiguos y nuevos en la misma cuenta', () => {
    const r = resumenPorCuenta([base, { ...base, cuenta_pcge: '636' }])
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ cuenta: '636', documentos: 2, base: 200, igv: 36 })
  })
})

describe('fechaComoDate', () => {
  it('no cambia de día por zona horaria', () => {
    expect(fechaComoDate('2026-01-15')?.getUTCDate()).toBe(15)
    expect(fechaComoDate('15/01/2026')).toBeNull()
  })
})
