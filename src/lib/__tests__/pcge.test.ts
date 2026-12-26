import { describe, expect, it } from 'vitest'
import { PCGE_CUENTAS, findPCGE, normalizarCuentaPCGE } from '../pcge'

describe('catálogo PCGE 2019', () => {
  it('no repite códigos', () => {
    const codigos = PCGE_CUENTAS.map((c) => c.codigo)
    expect(new Set(codigos).size).toBe(codigos.length)
  })
  it('usa los nombres oficiales en cuentas clave', () => {
    expect(findPCGE('635')?.nombre).toBe('Alquileres')
    expect(findPCGE('636')?.nombre).toBe('Servicios básicos')
    expect(findPCGE('656')?.nombre).toBe('Suministros')
    expect(findPCGE('3361')?.nombre).toBe('Equipo para procesamiento de información')
  })
})

describe('normalizarCuentaPCGE', () => {
  it('traduce códigos antiguos por significado', () => {
    expect(normalizarCuentaPCGE('63.5')).toBe('636') // servicios públicos → servicios básicos
    expect(normalizarCuentaPCGE('65.3')).toBe('635') // alquileres
    expect(normalizarCuentaPCGE('33.3')).toBe('3361') // equipos de cómputo
    expect(normalizarCuentaPCGE('60.1')).toBe('601')
  })
  it('deja sin traducir los códigos antiguos ambiguos', () => {
    expect(normalizarCuentaPCGE('64.1')).toBeNull()
    expect(normalizarCuentaPCGE('63.6')).toBeNull()
  })
  it('acepta códigos que ya son PCGE 2019', () => {
    expect(normalizarCuentaPCGE('601')).toBe('601')
    expect(normalizarCuentaPCGE(null)).toBeNull()
  })
})
