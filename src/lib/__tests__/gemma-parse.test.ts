import { describe, expect, it } from 'vitest'
import { parseJSON } from '../gemma'

describe('parseJSON (respuestas del modelo)', () => {
  it('lee JSON limpio', () => {
    expect(parseJSON<{ a: number }>('{"a":1}')).toEqual({ a: 1 })
  })
  it('quita bloques ```json', () => {
    expect(parseJSON<{ a: number }>('```json\n{"a":2}\n```')).toEqual({ a: 2 })
  })
  it('rescata el objeto cuando el modelo agrega texto alrededor', () => {
    expect(parseJSON<{ a: number }>('Claro, aquí está: {"a":3} ¡listo!')).toEqual({ a: 3 })
  })
  it('lanza error si no hay JSON', () => {
    expect(() => parseJSON('no hay nada')).toThrow()
  })
})
