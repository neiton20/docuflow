# Plan de desarrollo

**Estado:** secuencia propuesta. Las etapas se validan con pruebas antes de ampliar el alcance.

## Regla de trabajo

No construir todos los módulos simultáneamente. Cada etapa debe terminar con una capacidad funcional demostrable, pruebas y documentación mínima. Priorizar un MVP utilizable por un despacho real sobre una arquitectura sobredimensionada.

La estrategia será comenzar con un monolito modular sencillo. Se separarán procesos o servicios solo cuando exista una razón medible, no por anticipación.

## Etapa 0 — Cerrar diseño y riesgos técnicos

- Revisar requisitos confirmados, recomendaciones y pendientes.
- Definir entidades y relaciones principales.
- Definir roles y permisos iniciales.
- Acordar política de almacenamiento y despliegue propio.
- Ejecutar la prueba de concepto del motor DOCX definida en [Motor de plantillas DOCX](MOTOR_DOCX.md).
- Probar lectura de XLSX y extracción de texto/imagen en los formatos de entrada elegidos.
- Resolver si PDF entra en el primer alcance.
- Definir el contrato de entrada/salida del adaptador de IA y el manejo de secretos.

**Salida:** decisiones técnicas documentadas y riesgos críticos conocidos. No iniciar el editor de plantillas completo antes de aprobar la prueba DOCX.

## Etapa 1 — Fundamentos

- Crear estructura frontend/backend.
- Configurar React, FastAPI y MySQL.
- Configurar migraciones y entorno de desarrollo.
- Configurar lectura de variables de entorno y archivos locales ignorados por Git.
- Implementar autenticación inicial.
- Implementar organizaciones, usuarios, roles y autorización.
- Establecer pruebas de aislamiento entre organizaciones.

**Salida:** dos organizaciones de prueba no pueden consultar ni modificar datos entre sí.

## Etapa 2 — Clientes y expedientes

- Crear y administrar clientes.
- Crear varios expedientes por cliente.
- Definir estados y participantes básicos.
- Incorporar historial mínimo de cambios.
- Construir navegación y pantallas principales.

**Salida:** un usuario autorizado puede organizar el trabajo diario de un despacho.

## Etapa 3 — Archivos y documentos de origen

- Cargar JPG, PNG, DOCX y XLSX.
- Validar archivos y metadatos.
- Almacenar originales de forma segura.
- Consultar, descargar y eliminar según permisos.
- Registrar el ciclo de vida del procesamiento.

**Salida:** los archivos de un expediente están organizados y protegidos.

## Etapa 4 — Plantillas y campos

- Importar una plantilla DOCX.
- Visualizarla y explorar su estructura.
- Seleccionar fragmentos y asignarlos a campos mediante panel lateral.
- Definir campos de texto, números/moneda, fechas y adjuntos.
- Reutilizar campos en posiciones y documentos.
- Guardar y versionar la configuración de la plantilla.

**Salida:** una plantilla puede configurarse sin perder innecesariamente su formato y con vinculaciones verificadas.

## Etapa 5 — Formularios y datos

- Construir formularios únicos y por secciones.
- Permitir captura manual.
- Vincular datos con campos del expediente.
- Mostrar datos existentes y permitir correcciones controladas.
- Mantener relación entre dato y fuente cuando exista.

**Salida:** un expediente contiene datos estructurados revisables.

## Etapa 6 — Extracción asistida y validaciones

- Incorporar el adaptador de Gemini como proveedor inicial opcional.
- Leer la credencial desde `GEMINI_API_KEY` en el backend.
- Extraer valores desde documentos compatibles.
- Mostrar fuente del dato y resultados ambiguos.
- Permitir aceptar, corregir o rechazar valores.
- Validar formatos, obligatoriedad y contradicciones.
- Definir errores bloqueantes y advertencias.
- Mantener el flujo manual si Gemini no está configurado o no responde.

**Salida:** los datos pueden obtenerse manualmente o con asistencia, y siempre revisarse.

## Etapa 7 — Generación documental

- Mapear campos a plantillas.
- Generar DOCX editables.
- Soportar varios documentos desde un mismo expediente.
- Implementar vista previa y revisión.
- Descargar documentos individualmente y en ZIP.
- Probar fidelidad con plantillas reales variadas.

**Salida:** el despacho completa un flujo documental de principio a fin.

## Etapa 8 — Endurecimiento y piloto

- Revisar permisos y aislamiento.
- Añadir auditoría de operaciones relevantes.
- Probar copias de seguridad y restauración.
- Revisar límites de carga y errores de procesamiento.
- Mejorar accesibilidad, responsive y mensajes de error.
- Probar con usuarios de un despacho y recoger incidencias.
- Corregir problemas antes de ampliar formatos y automatizaciones.

**Salida:** versión piloto suficientemente estable para uso controlado.

## Orden de prioridad

1. Seguridad y aislamiento.
2. Gestión de clientes y expedientes.
3. Fiabilidad del motor DOCX.
4. Captura manual y formularios.
5. Validaciones.
6. IA opcional con Gemini.
7. Integraciones y automatización avanzada después del MVP.

## Criterio para avanzar

No avanzar solo porque una pantalla esté terminada. Cada etapa debe demostrar el flujo completo, validar permisos y manejar errores previsibles. La IA no debe ser una dependencia para que el producto funcione.
