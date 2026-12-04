# Kru · Importación de clientes

Aplicación local para transformar CSV de onboarding al modelo de Kru. La interfaz marca los campos pendientes en una tabla editable y permite aprobar y descargar los registros listos en JSON.

## Ejecutar la aplicación

Con Node.js 22.12 o una versión compatible más reciente, como Node.js 24 LTS:

```sh
npm ci
npm run dev
```

Abrí la dirección local que muestra Vite. Ingresá el nombre del cliente, elegí sus CSV y pulsá **Importar archivos**. Si hace falta cambiar una correspondencia, elegí el archivo y pulsá el encabezado de la columna. Los problemas de lectura ofrecen la acción **Ajustar archivo** en el listado de pendientes. Cada pendiente conserva su archivo y filas de origen en el detalle.

Completá los valores faltantes en la tabla. Si todas las filas sin moneda usan la misma, elegila y pulsá **Confirmar y completar**. La aplicación revalida el resultado con cada corrección. Los cambios viven en la sesión del navegador y los CSV originales no se editan.

Usá **Aprobar registros** al pie de la revisión y **Descargar aprobados (JSON)** junto al resumen. Podés descargar ese subconjunto mientras corregís el resto. Para incluir un bono o histórico, su empleado debe estar aprobado.

El resultado incluye los datos aprobados, el checklist y el reporte de pendientes de ese cliente. En **Todos los archivos**, los pendientes aparecen en tablas editables, una por archivo. Usá **Seleccionar archivo** para consultar todas las columnas de sus registros. Cuando todo esté aprobado, el botón **Finalizar importación** cierra la revisión y conserva el resultado disponible para descargar.

## Verificar el proyecto

```sh
npm run check
npm test
npm run build
```

La instalación descarga las dependencias. El motor no realiza solicitudes de red. Las pruebas de integración usan los seis CSV sintéticos de `test/fixtures/`, que también podés cargar en la aplicación. Si tenés los archivos originales de Kru, podés guardarlos en `csv-originales/` y seleccionarlos en la app. Esa carpeta y `resultados-locales/` quedan fuera de Git.

## Cómo se usa el motor

1. `readCsv` recibe un identificador de archivo, su nombre y su contenido. Devuelve las columnas, los valores originales y la línea física de cada fila.
2. `suggestBlock` y `suggestMapping` proponen el tipo y el mapeo según los encabezados. El llamador confirma o modifica esas propuestas. Puede indicar también el formato decimal si un valor admite dos interpretaciones.
3. `processImport` recibe los archivos con sus mapeos confirmados y el estado de revisión. Devuelve candidatos, incidencias, grupos de coincidencias y el checklist.
4. Las funciones de `src/review.ts` registran correcciones, consolidaciones, confirmaciones y aprobaciones. Cada acción devuelve un estado nuevo. Se usa ese estado para volver a llamar a `processImport` y obtener el resultado actualizado.
5. `approvedData` extrae los registros aprobados de ese cliente, agrupados por bloque. Un bono o histórico solo sale si su empleado también está aprobado.

Los originales se conservan en el resultado junto con su procedencia. Las correcciones se guardan aparte y el motor vuelve a evaluar toda la importación. Los empleados con el mismo nombre y documento normalizados y con valores equivalentes se consolidan automáticamente. Cuando hay valores en conflicto, la decisión queda en manos del revisor. Las pruebas de integración simulan el mapeo confirmado y las acciones de revisión.

## Resultado inicial de los ejemplos

Estos estados corresponden a la primera validación, antes de cualquier corrección o aprobación. Las muestras sintéticas reproducen los mismos estados y cantidades con datos ficticios.

| Cliente | Candidatos | Empleados | Bonos | Nómina | Vacaciones | Utilidades |
|---|---:|---|---|---|---|---|
| Panadería La Espiga | 10 | Completo | Parcial | Faltante | Parcial | Faltante |
| Logística Andina | 14 tras consolidar | Parcial | Completo | Completo | Faltante | Completo |

En La Espiga quedan pendientes un bono sin empleado y una fila de vacaciones sin días tomados. En Logística Andina se extraen tres bonos y se unifican dos filas de personal. La frecuencia `15 dias` se interpreta como quincenal. Quedan pendientes la moneda, un documento vacío y una fecha imposible. La prueba de corrección en lote usa una moneda simulada.
