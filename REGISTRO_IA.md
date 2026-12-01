# Registro de uso de IA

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
