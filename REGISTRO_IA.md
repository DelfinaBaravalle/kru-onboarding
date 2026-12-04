# Registro de uso de IA

## Resumen para la entrega

- **Análisis y arquitectura.** Codex inspeccionó los seis CSV, comparó alternativas y propuso un motor configurable. Delfina aprobó el procesamiento local con reglas de código y dejó para más adelante la evaluación de un asistente opcional de mapeo.
- **Revisión de la interfaz.** Delfina detectó que la confirmación obligatoria del mapeo y el listado inicial de incidencias agregaban trabajo. Pidió importar directamente, editar los datos en la tabla y ubicar los pendientes por archivo. Codex implementó y verificó los cambios.
- **Reglas y verificación.** Delfina confirmó que «15 días» equivale a quincenal y que los duplicados equivalentes se pueden consolidar. Codex implementó las reglas, ejecutó 13 pruebas automatizadas y verificó el recorrido en Chrome con los archivos originales. La corrección de moneda se probó con un dato simulado.

## Análisis inicial y reglas de importación

### Asistencia recibida

- La IA inspeccionó los seis CSV de ejemplo y comprobó localmente su lectura con un parser CSV estricto. Preparó el mapeo al modelo de Kru e identificó formatos de entrada, datos faltantes, un duplicado y una referencia sin empleado.
- La IA comparó el procesamiento local en el navegador con una arquitectura con API. Propuso un motor configurable basado en reglas y una interfaz para revisar el mapeo y corregir los registros.
- La IA usó dos filas de Logística Andina para explicar la detección de duplicados. Sus documentos coinciden después de normalizarlos y una de las filas contiene un bono. Propuso conservar la procedencia de ambas filas y validar el bono por separado.

### Correcciones y decisiones confirmadas

- Delfina señaló que cada cliente puede entregar archivos con estructuras distintas y pidió una solución dinámica. Aprobó detectar duplicados automáticamente con una regla general aplicada después del mapeo y la normalización del documento.
- Delfina cuestionó el ejemplo en el que una columna «ID personal» se asignaba a «Documento». La IA aclaró que ese encabezado podría referirse a un legajo interno y ajustó la propuesta. Delfina aprobó sugerir correspondencias para encabezados claros y dejar los ambiguos sin asignar hasta confirmar su significado.

## Arquitectura y posible asistencia de IA en el mapeo

- Delfina aprobó que el procesamiento inicial se ejecute íntegramente en el navegador mediante reglas de código. La aplicación debe funcionar de punta a punta sin depender de un LLM.
- Delfina pidió una arquitectura modular que permita incorporar más adelante un asistente opcional para sugerir el mapeo de encabezados desconocidos o ambiguos. Si se incorpora, cada sugerencia deberá pasar por confirmación humana y el asistente deberá operar sin recibir datos personales ni salariales.
- La evaluación del asistente queda para cuando el motor principal esté funcionando y probado. La integración quedó fuera del alcance de la etapa inicial.

## Herramientas de implementación

- La IA propuso TypeScript para los tipos del flujo de importación, Papa Parse para la lectura de CSV, Zod para validar registros normalizados, Vitest para las pruebas y React con Vite para la interfaz y su ejecución local.
- Delfina aprobó TypeScript, Papa Parse, Zod, Vitest y React con Vite.

## Validación y exportación de registros relacionados

- La IA propuso que un bono o histórico se pueda validar y revisar si su documento identifica a un empleado que todavía tiene datos pendientes. La exportación del registro relacionado requiere que ese empleado esté aprobado.
- Delfina aprobó exigir la aprobación del empleado para exportar sus bonos e históricos.

## Aprobación parcial de una importación

- La IA propuso permitir la exportación de un subconjunto válido y aprobado de la importación, con los registros pendientes visibles para revisión.
- Delfina aprobó la exportación parcial. Para exportar un bono o histórico sigue siendo necesario que su empleado esté aprobado.

## Checklist de información

- La IA propuso que el checklist refleje el estado de la información recibida. La aprobación determina qué registros se pueden exportar.
- Delfina aprobó los tres criterios. Un bloque está **completo** si se recibió y se resolvieron sus errores bloqueantes, o si el revisor confirma que la entrega fue intencionalmente vacía. Está **parcial** si quedan errores o hay un archivo vacío pendiente de confirmar. Está **faltante** si no se recibió información para ese bloque.
- La cobertura de empleados o períodos en los históricos solo se evalúa si Kru define qué espera recibir.

## Coincidencias en históricos

- La IA propuso agrupar candidatos dentro de cada importación por documento normalizado y período mensual en nómina, y por documento normalizado y año en vacaciones y utilidades.
- Delfina aprobó usar estas claves para detectar coincidencias y someterlas a revisión. Si los datos coinciden, el motor puede sugerir una consolidación que conserve la procedencia de ambas filas. El revisor puede confirmar que varias filas del mismo período son movimientos legítimos.

## Validación de valores numéricos

- La IA propuso bloquear los registros con campos numéricos obligatorios vacíos o valores que no admitan una conversión inequívoca. El cero se conserva como un valor informado.
- Delfina aprobó distinguir esos errores de los valores poco habituales cuya validez depende de las reglas de Kru. Casos como los días fraccionarios y los importes negativos se muestran como advertencias que requieren confirmación humana antes de aprobar el registro.

## Corrección en lote de campos obligatorios

- La IA propuso permitir completar un campo por fila o aplicar un valor a varias filas con ese campo vacío. Usó como ejemplo la moneda ausente en el CSV de empleados de Logística Andina.
- Delfina aprobó la corrección en lote cuando el valor se haya confirmado para todas las filas afectadas. Se conserva la corrección en el historial de cada fila. Si todavía se desconoce el valor, las filas quedan pendientes y el resto se sigue procesando.

## Trazabilidad y revalidación

- La IA propuso conservar las filas originales y registrar cada corrección por separado. Usó como ejemplos completar la moneda en lote y corregir un documento, lo que puede afectar duplicados y vínculos con bonos e históricos.
- Delfina aprobó conservar el original, registrar las correcciones por separado y revalidar los registros afectados antes de aprobarlos.

## Primera implementación del motor

- Delfina aprobó implementar y probar primero el motor con los seis CSV de ejemplo. La interfaz quedó para la siguiente etapa.
- La IA implementó en TypeScript la lectura, el mapeo, la normalización, las validaciones, el checklist y las operaciones de revisión y aprobación. La implementación recalcula el resultado de toda la importación después de una corrección.
- Las primeras pruebas mostraron que las filas en blanco podían afectar la detección del delimitador y que una corrección podía dejar desactualizada una decisión sobre duplicados. La IA ajustó la detección y verificó que el grupo vuelva a revisión cuando cambian sus datos.
- La IA verificó el motor con el chequeo de tipos y 13 pruebas de Vitest, incluidas pruebas de integración para ambos clientes. La corrección en lote de moneda se probó con un valor simulado.

## Primera interfaz de importación

- Delfina aprobó implementar el flujo de carga de archivos, confirmación del mapeo y consulta del checklist y las incidencias.
- La IA implementó la interfaz con React y Vite. Agregó vista previa de los CSV, selección del tipo de archivo y edición de las correspondencias antes de procesar.
- La IA verificó la compilación, las 13 pruebas del motor y el flujo en Chrome con ambos clientes. También usó un CSV sintético para comprobar que «ID personal» queda sin asignar hasta que el revisor elige el campo de destino.
- La IA actualizó Zod, Vitest y Vite durante esta etapa. La auditoría de npm mostró cero avisos después de la actualización.

## Preparación del repositorio

- A pedido de Delfina, la IA creó el repositorio privado de GitHub. Delfina aprobó usar muestras sintéticas para el primer envío y mantener los CSV originales en su equipo.
- La IA creó seis muestras con datos ficticios, redirigió las pruebas de integración a esas muestras y configuró Git para excluir los CSV fuera de la carpeta de pruebas.
- La compilación y las 13 pruebas pasaron con las muestras sintéticas. El procesamiento sigue siendo local y la evaluación de un LLM opcional queda pendiente.

## Simplificación de la interfaz

- Delfina señaló que revisar el mapeo en una pantalla intermedia y leer una tabla de incidencias repetidas agregaba trabajo. Pidió que la aplicación intente importar directamente y marque los pendientes de forma visual.
- La IA quitó la pantalla intermedia, agrupó las incidencias repetidas y dejó el checklist y los ajustes de archivo disponibles desde el resultado.
- La IA verificó la compilación, las 13 pruebas del motor y el flujo en Chrome con los CSV originales de los dos clientes. También verificó que un archivo de tipo desconocido puede configurarse desde el resultado.

## Corrección desde la tabla

- Delfina pidió ver los datos en una planilla, con las celdas pendientes marcadas y la posibilidad de completar los valores ahí mismo. También planteó si la aplicación podía sugerir o suponer una moneda.
- La IA implementó correcciones por celda y un selector de moneda para completar los valores vacíos en lote. El selector requiere elegir y confirmar el código. La IA propuso dejar la moneda abierta cuando el archivo no aporta evidencia para inferirla.
- La IA verificó en Chrome la corrección en lote de moneda y las correcciones de documento y frecuencia con el archivo original de Logística Andina, usando valores de prueba en la sesión. La compilación y las 13 pruebas del motor pasaron.

## Consolidación automática y cierre de la importación

- Delfina pidió unir automáticamente empleados que coinciden en nombre y documento, interpretar «15 días» como quincenal y poder avanzar después de corregir los datos.
- La IA implementó ambas reglas con código. La consolidación conserva los orígenes y mantiene en revisión las coincidencias con datos en conflicto. También conectó la aprobación parcial y la descarga JSON a la interfaz.
- La IA verificó en Chrome el flujo con el archivo original de Logística Andina y valores simulados para las correcciones. Comprobó la descarga parcial y la final. La compilación y las 13 pruebas del motor pasaron.

## Formato visible de fechas

- Delfina pidió que las fechas válidas se adapten automáticamente al formato de Kru. La IA corrigió la tabla para mostrar el valor normalizado después de guardar una edición y verificó en Chrome que la tabla y la descarga muestran el mismo valor.

## Pantalla de revisión terminada

- Delfina aprobó mostrar un cierre cuando todos los registros recibidos estén aprobados y no queden problemas de archivo. La IA agregó el total aprobado, la descarga del resultado y la opción de iniciar otra importación.
- La IA verificó en Chrome el cierre con 14 registros aprobados, la descarga, el checklist con vacaciones faltantes y la confirmación antes de limpiar la sesión para una nueva importación. La compilación y las 13 pruebas del motor pasaron.

## Columnas visibles durante la revisión

- Delfina planteó ocultar las columnas sin errores. La IA dejó visibles por defecto los campos con pendientes y los necesarios para identificar la fila, con una opción para consultar todas las columnas.

## Acceso directo a pendientes

- Delfina señaló que seleccionar los bloques uno por uno dificultaba encontrar los pendientes. La IA agregó accesos por bloque con su conteo y sincronizó el resumen con la tabla. La compilación y las 13 pruebas del motor pasaron.

## Pendientes por archivo y resultado de importación

- Delfina aprobó incluir los aprobados, el checklist y el reporte de pendientes en una sola descarga. También pidió ver los errores en la pantalla principal y propuso una pestaña por archivo para facilitar la selección.
- La IA agrupó los pendientes por archivo en la vista principal, conectó cada incidencia con la tabla o el ajuste de archivo y agregó un selector visible por archivo. La descarga JSON incluye los tres componentes y mantiene el procesamiento local.

## Filtro de filas

- Delfina pidió mantener todas las columnas visibles y sugirió ocultar las filas que ya estaban bien. La IA dejó la vista de pendientes como predeterminada y agregó la opción «Mostrar todas las filas».

## Vista unificada de pendientes

- Delfina pidió que «Todos los archivos» muestre los errores juntos en el mismo lugar. La IA agregó una tabla editable para los pendientes de todos los CSV y mantuvo las pestañas individuales para consultar las filas con sus columnas.

## Edición del mapeo desde los encabezados

- Delfina sugirió editar el mapeo desde las columnas y señaló que el panel fijo de ajustes era poco intuitivo. La IA agregó un selector de origen a los encabezados y dejó los ajustes de lectura accesibles desde los problemas del archivo.

## Pulido visual de la interfaz

- Delfina propuso consultar la habilidad frontend-design de Anthropic. La IA consultó la guía pública como referencia y ajustó la jerarquía visual, la paleta, los contenedores de carga y revisión, y la distinción entre pestañas activas y acciones.

- Delfina pidió centrar el formulario de carga y darle un diseño más original. La IA centró el formulario, diseñó una zona de carga con una ilustración de CSV y agregó arrastrar y soltar. Verificó el centrado, el ancho móvil y el arrastre en Chrome.

## Selector de archivos y cierre explícito

- Delfina pidió reemplazar las pestañas de cada archivo por un selector junto a «Todos los archivos» y ubicar «Finalizar importación» al pie. La IA implementó ambos cambios y mantuvo la descarga junto al resumen superior.

- Delfina planteó mostrar el checklist primero para dar contexto. La IA lo dejó visible al inicio del resultado, antes de las acciones y la tabla de pendientes.

- Delfina confirmó que la acción principal debía estar al pie y pasar de aprobar registros a finalizar la importación. La IA movió la aprobación al pie y mantuvo la descarga junto al resumen, disponible desde la primera aprobación.

- Delfina pidió que «Todos los archivos» muestre una tabla por CSV, con el nombre del archivo como encabezado. La IA agrupó los pendientes por archivo y conservó la edición en cada tabla.

## Commit intermedio y validación con los archivos originales

- Delfina pidió guardar un commit intermedio entre la primera versión y la entrega final. La IA creó el commit local `cf115bf`.
- La IA ejecutó la compilación y las 13 pruebas, y verificó en Chrome la importación, revisión, aprobación parcial, descarga y finalización con los CSV originales de los dos clientes.
- La IA guardó dos exportaciones parciales en `resultados-locales/`, excluido de Git. Panadería conserva sus dos pendientes originales. En Andina se usó USD únicamente como valor simulado para probar la corrección en lote. El documento y la fecha quedaron pendientes en esa exportación.

## Paleta violeta

- Delfina compartió una referencia visual de Kru y pidió una interfaz violeta. La IA actualizó la paleta de navegación, acciones y carga de archivos, conservando los colores semánticos de los estados.

- Delfina pidió incorporar el logo de Kru. La IA usó el logo publicado en el sitio oficial y lo incorporó como recurso local del encabezado.
