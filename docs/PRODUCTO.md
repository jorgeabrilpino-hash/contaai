# ContaAI — problema, usuario y alcance

_Actualizado: 26 dic 2026_

## 1. Lo que contó el contador entrevistado (mayo 2026)

Resumen en nuestras palabras de una entrevista a un asistente contable:

1. Las empresas sacan de su sistema de ventas un reporte (Excel) y el sistema
   contable (Concar, Siscont, etc.) lo importa. El trabajo pesado no está en
   las ventas: SUNAT ya las conoce y son correlativas.
2. **Las compras son el problema.** SUNAT también las conoce, pero el contador
   tiene que decidir cuáles son aceptables para el rubro de la empresa (ej. un
   restaurante que factura combustible) y sacarlas o agregarlas al reporte.
3. Hay que validar que cada comprobante exista y esté aceptado en SUNAT: que te
   den una factura no significa que sea válida.
4. Cada compra se registra con su cuenta contable. Los movimientos repetidos
   (pasajes, la misma papelería) casi siempre van a la misma cuenta.
5. El volumen cambia mucho: una ferretería puede tener 50 facturas al mes; una
   empresa de transporte, 150 boletas al día.
6. Hay plazo: se declara cada mes según el último dígito del RUC, y después de
   declarar el mes queda cerrado.

## 2. Qué exige SUNAT hoy

- **Comprobantes electrónicos (CPE):** facturas y boletas se emiten en XML UBL
  2.1; SUNAT los recibe y conserva.
- **SIRE:** SUNAT arma una propuesta del Registro de Compras Electrónico (RCE)
  y del Registro de Ventas (RVIE) con los CPE recibidos. El contribuyente la
  acepta, la complementa (incluye/excluye comprobantes, agrega ajustes) y
  genera el registro. Reemplaza de forma gradual los registros de compras y
  ventas del PLE. La mayoría de contribuyentes ya está obligada desde
  2023–2025; para principales contribuyentes con ingresos mayores a 2,300 UIT
  se postergó a octubre de 2026 (R.S. 000125-2026/SUNAT).
- **API del SIRE:** SUNAT publica servicios REST para descargar la propuesta,
  incluir/excluir comprobantes y subir archivos. Se autentica con credenciales
  de API creadas en el portal SOL **y la Clave SOL del contribuyente**. Las
  cargas son `.txt` en `.zip`.
- **Libros electrónicos (PLE):** se mantienen para otros libros (diario, mayor,
  etc.) con sus formatos TXT.

Fuentes: manual "Servicios Web API – SIRE Compras" v29 (SUNAT, sep 2026),
El Peruano (2 jul 2026), blog de Alegra sobre SIRE (feb 2025).

## 3. Qué no resuelve SUNAT y sí ContaAI

| Paso del contador | SUNAT / SIRE | Software contable | ContaAI |
|---|---|---|---|
| Juntar comprobantes del mes | Propuesta RCE con CPE | Importa Excel/TXT | Recibe fotos/PDF del cliente por enlace o bot |
| ¿Es gasto del negocio? | No | No | Sugiere y marca lo dudoso según rubro |
| Cuenta PCGE | No | Plantillas manuales | Sugiere cuenta PCGE 2019 y aprende repeticiones (pendiente) |
| Validar RUC / montos | Valida CPE | Parcial | Marca RUC inválido, montos que no cuadran, duplicados |
| Registrar | Genera registro | Asientos y libros | Excel listo para importar y cruzar con SIRE |

## 4. Para quién

**Primero: contadores independientes y estudios pequeños (1–5 personas) que
llevan 10–50 empresas MYPE.** Son quienes cargan con el volumen y deciden la
herramienta. La pyme no clasifica cuentas: solo manda fotos.

## 5. Qué es y qué no es

- **Es** una capa de revisión de compras que se conecta con lo que el contador
  ya usa: SIRE de un lado, su sistema contable del otro.
- **No es** un software contable nuevo, ni un facturador, ni presenta
  declaraciones a SUNAT.

## 6. Siguiente etapa (ver PENDIENTES.md)

1. Leer XML/PDF de CPE además de fotos.
2. Importar la propuesta del RCE (archivo descargado del portal; luego API).
3. Cruce: qué está en SIRE y no en ContaAI, y al revés.
4. Memoria por proveedor: "este RUC siempre va a la 631".
5. Plantillas de exportación para Concar, Siscont y Contasis.
