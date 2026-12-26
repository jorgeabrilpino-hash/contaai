/**
 * Plan Contable General Empresarial (PCGE 2019) — Perú
 *
 * Cuentas de compras y gastos más frecuentes en MYPEs, con los códigos y
 * nombres oficiales del PCGE 2019 (Consejo Normativo de Contabilidad, MEF).
 * Fuente: https://cdn.www.gob.pe/uploads/document/file/315820/PCGE_2019.pdf
 *
 * Antes de este cambio el catálogo usaba códigos tipo "63.5" que no siempre
 * coincidían con el PCGE real (por ejemplo "63.5 Servicios públicos", cuando en
 * el PCGE 635 es Alquileres y 636 es Servicios básicos). Los códigos antiguos
 * se traducen con `normalizarCuentaPCGE` para no perder los datos guardados.
 */
export const PCGE_CUENTAS = [
  // 60 Compras
  { codigo: '601', nombre: 'Mercaderías' },
  { codigo: '602', nombre: 'Materias primas' },
  { codigo: '603', nombre: 'Materiales auxiliares, suministros y repuestos' },
  { codigo: '604', nombre: 'Envases y embalajes' },
  { codigo: '609', nombre: 'Costos vinculados con las compras' },

  // 63 Gastos de servicios prestados por terceros
  { codigo: '631', nombre: 'Transporte, correos y gastos de viaje' },
  { codigo: '632', nombre: 'Asesoría y consultoría' },
  { codigo: '633', nombre: 'Producción encargada a terceros' },
  { codigo: '634', nombre: 'Mantenimiento y reparaciones' },
  { codigo: '635', nombre: 'Alquileres' },
  { codigo: '636', nombre: 'Servicios básicos' },
  { codigo: '637', nombre: 'Publicidad, publicaciones, relaciones públicas' },
  { codigo: '638', nombre: 'Servicios de contratistas' },
  { codigo: '639', nombre: 'Otros servicios prestados por terceros' },
  { codigo: '6391', nombre: 'Gastos bancarios' },

  // 64 Gastos por tributos
  { codigo: '641', nombre: 'Gobierno nacional' },
  { codigo: '643', nombre: 'Gobierno local' },

  // 65 Otros gastos de gestión
  { codigo: '651', nombre: 'Seguros' },
  { codigo: '652', nombre: 'Regalías' },
  { codigo: '653', nombre: 'Suscripciones' },
  { codigo: '654', nombre: 'Licencias y derechos de vigencia' },
  { codigo: '656', nombre: 'Suministros' },
  { codigo: '659', nombre: 'Otros gastos de gestión' },

  // 67 Gastos financieros
  { codigo: '673', nombre: 'Intereses por préstamos y otras obligaciones' },

  // 33 Propiedad, planta y equipo (activo fijo)
  { codigo: '333', nombre: 'Maquinaria y equipo de explotación' },
  { codigo: '334', nombre: 'Unidades de transporte' },
  { codigo: '335', nombre: 'Muebles y enseres' },
  { codigo: '336', nombre: 'Equipos diversos' },
  { codigo: '3361', nombre: 'Equipo para procesamiento de información' },
  { codigo: '337', nombre: 'Herramientas y unidades de reemplazo' },

  // 34 Intangibles
  { codigo: '341', nombre: 'Concesiones, licencias y otros derechos' },
  { codigo: '343', nombre: 'Programas de computadora (software)' },
] as const

export type PCGECuenta = (typeof PCGE_CUENTAS)[number]
export type PCGECodigo = PCGECuenta['codigo']

/**
 * Códigos que usaba ContaAI antes de alinear el catálogo con el PCGE 2019.
 * Se traducen por SIGNIFICADO, no por número: "63.5 Servicios públicos"
 * pasa a 636 (Servicios básicos), no a 635 (Alquileres).
 *
 * Se dejan FUERA a propósito los códigos que el catálogo y el prompt antiguos
 * usaban con dos significados distintos (64.1 era "Gobierno central" en el
 * catálogo y "Suministros" en el prompt; 63.6 era "Comunicaciones" y
 * "Seguros"; 33.4 era "Unidades de reemplazo" y "Equipos de transporte").
 * Esos quedan sin traducir para que el contador los revise.
 */
const CODIGOS_ANTIGUOS: Record<string, PCGECodigo> = {
  '60.1': '601',
  '60.2': '602',
  '60.3': '603',
  '60.5': '604', // "Envases y embalajes"
  '60.9': '659', // fallback antiguo "Otras compras"
  '63.1': '631',
  '63.2': '632',
  '63.3': '633',
  '63.4': '634',
  '63.5': '636', // "Servicios públicos (agua, luz, gas)"
  '63.7': '637',
  '63.8': '639', // "Servicios de seguridad y vigilancia"
  '63.9': '639',
  '64.2': '643', // "Gobierno local (arbitrios, licencias)"
  '65.1': '651',
  '65.2': '652',
  '65.3': '635', // "Alquileres"
  '65.6': '653', // "Suscripciones"
  '33.1': '333',
  '33.5': '335', // "Muebles y enseres"
  '33.2': '334', // "Equipos de transporte"
  '33.3': '3361', // "Equipos de cómputo"
  '33.6': '336',
  '33.7': '337',
  '34.1': '341',
  '34.4': '343', // "Programas de cómputo (software)"
  '67.1': '673',
  '67.2': '6391', // "Comisiones y gastos bancarios"
}

/**
 * Devuelve el código PCGE 2019 equivalente. Si el código ya es válido lo
 * devuelve tal cual; si es un código antiguo de ContaAI lo traduce; si no se
 * reconoce devuelve null para que el contador lo revise.
 */
export function normalizarCuentaPCGE(codigo: string | null | undefined): PCGECodigo | null {
  if (!codigo) return null
  const limpio = codigo.trim()
  const directo = PCGE_CUENTAS.find((c) => c.codigo === limpio)
  if (directo) return directo.codigo
  return CODIGOS_ANTIGUOS[limpio] ?? null
}

/**
 * Busca una cuenta PCGE por su código (acepta códigos antiguos de ContaAI).
 */
export function findPCGE(codigo: string): PCGECuenta | undefined {
  const normalizado = normalizarCuentaPCGE(codigo)
  return normalizado ? PCGE_CUENTAS.find((c) => c.codigo === normalizado) : undefined
}

/**
 * Busca cuentas PCGE por texto (código o nombre)
 */
export function searchPCGE(query: string): PCGECuenta[] {
  const q = query.toLowerCase()
  return PCGE_CUENTAS.filter(
    (c) => c.codigo.includes(q) || c.nombre.toLowerCase().includes(q)
  )
}
