# Requisitos del MVP

**Estado:** borrador de requisitos basado en las respuestas de descubrimiento del producto.  
**Producto:** DocuFlow (nombre provisional).

Las etiquetas distinguen el grado de certeza:
- **Confirmado:** solicitado o elegido expresamente para el MVP.
- **Recomendación:** propuesta para resolver una decisión que quedó abierta.
- **Pendiente:** necesita definición antes de implementar esa parte.

## 1. Objetivo

Construir una aplicación web para despachos que permita organizar clientes y expedientes, configurar plantillas documentales, capturar datos una sola vez, validar su consistencia y generar documentos editables.

El MVP debe resolver varios procesos documentales desde el principio, pero no necesita cubrir todos los formatos, automatizaciones e integraciones de la visión futura.

## 2. Usuarios iniciales

**Confirmado**
- Contadores que revisan o aprueban documentos.
- Empleados y asistentes contables que preparan la información.
- Producto preparado para varios despachos, con permisos y aislamiento de información.

## 3. Organización de la información

**Recomendación inicial**
- Un despacho se representa como una organización o espacio de trabajo.
- La organización contiene usuarios, clientes, plantillas y expedientes.
- Un cliente puede tener varios expedientes.
- Un expediente agrupa participantes, documentos originales, datos capturados, documentos generados y su historial.
- Los datos de un cliente pertenecen al espacio de trabajo que los creó; no se comparten automáticamente entre despachos.

Esta estructura evita mezclar clientes con expedientes y permite que un mismo cliente tenga distintos trámites.

**Pendiente:** definir cómo se representa una cuenta individual que todavía no pertenece a un despacho y si puede convertirse posteriormente en organización.

## 4. Importación y archivos

**Confirmado**
- Excel (.xlsx).
- Word (.docx).
- Imágenes JPG y PNG.
- Documentos escaneados.
- Conservar los archivos originales cuando el usuario elija guardarlos.

**Pendiente**
- Confirmar si PDF será un formato de entrada del MVP, tanto digital como escaneado.
- Definir límites de tamaño, cantidad y tipos de archivo.
- Definir si se importarán hojas de cálculo como fuentes de datos, como plantillas o ambas cosas.

## 5. Plantillas y campos

**Confirmado**
- Configurar plantillas mediante selección de texto en el documento y mediante un panel lateral.
- Crear y administrar campos reutilizables.
- Los campos seleccionados para el MVP son:
  - Texto y párrafos.
  - Números y moneda.
  - Fechas.
  - Imágenes y archivos adjuntos.
- Permitir que un mismo campo alimente varias posiciones y varios documentos.
- Mantener el formato original del documento en la medida técnicamente posible.

**Pendiente**
- Definir el comportamiento exacto de la variable en el documento: marcador visible o vinculación interna.
- Delimitar qué elementos de formato de Word deben preservarse obligatoriamente.
- Los campos de selección/listas y los campos calculados pertenecen a la visión general, pero no están confirmados para el primer MVP.

## 6. Formularios y captura de datos

**Confirmado**
- Formularios combinables: formulario único, secciones y formularios dinámicos.
- Poder completar datos manualmente.
- Reutilizar los datos capturados para generar varios documentos.
- Permitir revisar y corregir los datos antes de generar.

## 7. IA y extracción

**Confirmado**
- IA opcional; el flujo manual debe seguir funcionando si no se usa IA.
- Extraer datos desde fotos y documentos compatibles.
- Asociar los datos extraídos con campos del expediente.
- Mostrar el documento o fragmento de origen de cada dato.
- Permitir corrección manual.
- Detectar contradicciones entre fuentes.

**Confirmado**
- Gemini será el proveedor inicial de IA.
- La credencial se configurará en el backend mediante la variable de entorno `GEMINI_API_KEY`; nunca se expondrá al frontend ni se incluirá en Git.

**Pendiente**
- Modelo de Gemini y límites concretos por tipo de archivo.
- Política de confianza, revisión y tratamiento de resultados ambiguos.
- Configuración del consentimiento y de qué contenido puede enviarse a servicios externos.
- Límites de uso y presupuesto para controlar el consumo.

La IA propone datos; no debe aprobarlos ni generar documentos finales sin la revisión humana prevista.

## 8. Validaciones

**Confirmado**
- Validar formatos de fechas, números e identificaciones.
- Validar campos obligatorios.
- Detectar contradicciones y problemas de consistencia entre documentos.
- Avisar cuando falte información.
- Bloquear la generación cuando existan errores importantes pendientes de revisión.

**Pendiente**
- Definir niveles de severidad y qué reglas bloquean, advierten o solo informan.
- Definir reglas iniciales por tipo de documento y cuáles podrá configurar cada despacho.

## 9. Generación y salida

**Confirmado**
- Generar archivos Word editables (.docx).
- Mostrar una vista previa antes de descargar.
- Permitir generar un conjunto de documentos.
- Descargar el conjunto como ZIP.
- Revisar los documentos generados antes de considerarlos definitivos.

**Pendiente**
- PDF como formato de salida: no fue seleccionado expresamente para el MVP.
- Definir si se permitirá editar el documento generado dentro de la aplicación o solo descargarlo para editarlo externamente.
- Definir reglas de nombres y estructura del ZIP.

## 10. Persistencia y almacenamiento

**Confirmado**
El usuario debe poder decidir qué conservar. Los elementos contemplados son:
- Clientes y expedientes.
- Plantillas y campos.
- Documentos originales y archivos incorporados.
- Documentos generados.
- Historial.
- Configuración de la organización.

**Confirmado:** el almacenamiento inicial debe poder residir en una computadora o servidor propio del despacho.

**Pendiente:** política de copias de seguridad, restauración, retención y borrado definitivo; sincronización y acceso remoto según el despliegue.

## 11. Seguridad y operación multi-despacho

**Confirmado**
- Aplicación preparada para varios despachos.
- Permisos y aislamiento de la información.
- Seguridad y control de acceso desde el diseño.

**Requisitos de diseño**
- Cada consulta y operación sobre clientes, expedientes, archivos y plantillas debe estar limitada a la organización autorizada.
- La autorización debe verificarse en el backend, no solo ocultando opciones en la interfaz.
- Los archivos almacenados deben respetar el mismo aislamiento que los registros de base de datos.

**Pendiente**
- Matriz inicial de roles y permisos.
- Autenticación, recuperación de cuenta y segundo factor.
- Auditoría y registro de operaciones sensibles.
- Cifrado, copias de seguridad y gestión de sesiones.
- Modelo de instalación y actualizaciones en servidores propios.

## 12. Plataforma y tecnología

**Confirmado**
- Aplicación web usable desde varios dispositivos.
- React para frontend.
- FastAPI para backend.
- MySQL para base de datos.
- Almacenamiento en computadora o servidor propio del despacho.

**Fuera del alcance inicial salvo decisión posterior**
- Aplicaciones móviles nativas.
- Aplicación de escritorio completa.
- Marketplace de integraciones.
- Automatizador visual general.
- Firma electrónica integrada.
- Sincronización offline avanzada.

## 13. Criterios de aceptación del MVP

El MVP podrá considerarse útil cuando un despacho pueda:

1. Crear su espacio de trabajo y administrar usuarios con permisos básicos.
2. Registrar varios clientes y crear varios expedientes por cliente.
3. Incorporar documentos y archivos compatibles.
4. Configurar una plantilla Word y asociar fragmentos del documento con campos.
5. Capturar los datos manualmente y, cuando esté habilitada, usar extracción asistida por IA.
6. Consultar el origen de los datos extraídos y corregirlos.
7. Detectar faltantes, formatos inválidos y contradicciones relevantes.
8. Completar un formulario y reutilizar sus datos en varios documentos.
9. Generar documentos Word editables, revisarlos y descargar el conjunto en ZIP.
10. Conservar o descartar la información según las opciones disponibles.
11. Mantener separados los datos de distintas organizaciones, incluso ante intentos de acceso no autorizado.

## 14. Fuera de alcance por ahora

No se considera requisito de la primera entrega implementar toda la visión futura: automatizaciones complejas, integraciones con correo y almacenamiento de terceros, API pública, marketplace, firma electrónica, aplicaciones móviles nativas, operación offline completa, analítica avanzada ni todos los formatos documentales.
