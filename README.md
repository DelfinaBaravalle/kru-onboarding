# Kru · Importación de clientes

Aplicación local para transformar CSV de onboarding al modelo de Kru. La interfaz permite cargar archivos, confirmar el mapeo y consultar el checklist y las incidencias. La corrección, la aprobación y la descarga desde pantalla quedan para las siguientes etapas.

## Ejecutar la aplicación

Con Node.js 22.12 o una versión compatible más reciente, como Node.js 24 LTS:

```sh
npm ci
npm run dev
```

Abrí la dirección local que muestra Vite. Ingresá el nombre del cliente y elegí sus archivos CSV. Revisá el tipo de archivo y las columnas sugeridas antes de procesar.

## Verificar el proyecto

```sh
npm run check
npm test
npm run build
```

La instalación descarga las dependencias. El motor no realiza solicitudes de red. Las pruebas de integración usan los seis CSV sintéticos de `test/fixtures/`, que también podés cargar en la aplicación. Los CSV originales de clientes se mantienen fuera de Git.

## Cómo se usa el motor

1. `readCsv` recibe un identificador de archivo, su nombre y su contenido. Devuelve las columnas, los valores originales y la línea física de cada fila.
2. `suggestBlock` y `suggestMapping` proponen el tipo y el mapeo según los encabezados. El llamador confirma o modifica esas propuestas. Puede indicar también el formato decimal si un valor admite dos interpretaciones.
3. `processImport` recibe los archivos con sus mapeos confirmados y el estado de revisión. Devuelve candidatos, incidencias, grupos de coincidencias y el checklist.
4. Las funciones de `src/review.ts` registran correcciones, consolidaciones, confirmaciones y aprobaciones. Cada acción devuelve un estado nuevo. Se usa ese estado para volver a llamar a `processImport` y obtener el resultado actualizado.
5. `approvedData` extrae los registros aprobados de ese cliente, agrupados por bloque. Un bono o histórico solo sale si su empleado también está aprobado.

Los originales se conservan en el resultado junto con su procedencia. Las correcciones se guardan aparte y el motor vuelve a evaluar toda la importación. Si cambian los datos de un grupo duplicado, se revisa nuevamente su resolución. Las pruebas de integración simulan el mapeo confirmado y las acciones de revisión.

## Resultado inicial de los ejemplos

Estos estados corresponden a la primera validación, antes de cualquier corrección o aprobación. Las muestras sintéticas reproducen los mismos estados y cantidades con datos ficticios.

| Cliente | Candidatos | Empleados | Bonos | Nómina | Vacaciones | Utilidades |
|---|---:|---|---|---|---|---|
| Panadería La Espiga | 10 | Completo | Parcial | Faltante | Parcial | Faltante |
| Logística Andina | 15 | Parcial | Parcial | Parcial | Faltante | Parcial |

En La Espiga quedan pendientes un bono sin empleado y una fila de vacaciones sin días tomados. En Logística Andina se extraen tres bonos del archivo de personal. Quedan pendientes la moneda de los empleados, el grupo duplicado, un documento vacío, una fecha imposible y la equivalencia de `15 dias`. Los bloques relacionados con el grupo duplicado aparecen parciales hasta resolver la identidad. La prueba de corrección en lote usa una moneda simulada y los archivos originales siguen siendo la fuente de los datos de ejemplo.
