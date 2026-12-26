import { describe, expect, it } from 'vitest'
import {
  esRucValido,
  montosCuadran,
  observacionesComprobante,
  periodoDesdeFecha,
  separarSerieNumero,
  tipoComprobanteSunat,
} from '../sunat'

describe('esRucValido', () => {
  it('acepta un RUC real con dígito verificador correcto (RUC de SUNAT)', () => {
    expect(esRucValido('20131312955')).toBe(true)
  })
  it('rechaza un RUC con el último dígito cambiado (error típico de OCR)', () => {
    expect(esRucValido('20131312956')).toBe(false)
  })
  it('rechaza longitudes y prefijos inválidos', () => {
    expect(esRucValido('2013131295')).toBe(false)
    expect(esRucValido('99131312955')).toBe(false)
    expect(esRucValido(null)).toBe(false)
  })
})

describe('separarSerieNumero', () => {
  it('separa serie y número', () => {
    expect(separarSerieNumero('F001-00001234')).toEqual({ serie: 'F001', numero: '00001234' })
    expect(separarSerieNumero(' b003 - 87 ')).toEqual({ serie: 'B003', numero: '87' })
  })
  it('devuelve null si no hay formato claro', () => {
    expect(separarSerieNumero('00001234')).toBeNull()
    expect(separarSerieNumero(null)).toBeNull()
  })
})

describe('tipoComprobanteSunat', () => {
  it('usa los códigos de la Tabla 10', () => {
    expect(tipoComprobanteSunat('factura')).toBe('01')
    expect(tipoComprobanteSunat('boleta')).toBe('03')
    expect(tipoComprobanteSunat(null)).toBe('')
  })
})

describe('periodoDesdeFecha', () => {
  it('una factura de enero subida en febrero va al período de enero', () => {
    expect(periodoDesdeFecha('2026-01-28', '2026-02')).toBe('2026-01')
  })
  it('sin fecha usa el respaldo', () => {
    expect(periodoDesdeFecha(null, '2026-02')).toBe('2026-02')
    expect(periodoDesdeFecha('28/01/2026', '2026-02')).toBe('2026-02')
  })
})

describe('montosCuadran y observaciones', () => {
  it('base + IGV = total', () => {
    expect(montosCuadran(100, 18, 118)).toBe(true)
    expect(montosCuadran(100, 18, 120)).toBe(false)
  })
  it('lista lo que el contador debe revisar', () => {
    const obs = observacionesComprobante({
      ruc_emisor: '20131312956',
      serie_numero: null,
      monto_base: 100,
      igv: 18,
      total: 120,
      fecha_emision: '2026-01-10',
    })
    expect(obs).toContain('El RUC del emisor no pasa la validación')
    expect(obs).toContain('Falta la serie y número o no se leyó bien')
    expect(obs).toContain('Base + IGV no coincide con el total')
  })
  it('un comprobante correcto no tiene observaciones', () => {
    expect(
      observacionesComprobante({
        ruc_emisor: '20131312955',
        serie_numero: 'F001-00000001',
        monto_base: 100,
        igv: 18,
        total: 118,
        fecha_emision: '2026-01-10',
      })
    ).toEqual([])
  })
})
