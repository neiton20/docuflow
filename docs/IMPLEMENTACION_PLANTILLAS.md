# Implementación del flujo de plantillas DOCX

## Alcance implementado

El módulo `backend/modulos/plantillas` incorpora un flujo inicial de trabajo con plantillas Word:

1. Importación de archivos DOCX y almacenamiento del original.
2. Inspección de texto en párrafos del cuerpo y párrafos ubicados dentro de celdas de tablas.
3. Selección de un fragmento de texto en la interfaz.
4. Creación de un campo con clave, etiqueta, tipo, obligatoriedad y ayuda.
5. Generación automática de un formulario a partir de los campos definidos.
6. Generación de una copia DOCX en la que se reemplazan únicamente los fragmentos vinculados.
7. Descarga del documento generado e historial básico por plantilla.

La plantilla original se conserva y no se modifica durante la generación.

## Arquitectura

Se adopta la organización modular del repositorio:

- `backend/database/database.py`: conexión y metadata compartida de SQLAlchemy.
- `backend/modulos/plantillas/models.py`: plantillas, campos y envíos.
- `backend/modulos/plantillas/schemas.py`: contratos de entrada.
- `backend/modulos/plantillas/services.py`: inspección DOCX, validación, almacenamiento y reemplazo OOXML a través de python-docx.
- `backend/modulos/plantillas/router.py`: endpoints del módulo.
- `frontend/src/modules/plantillas/api/`: comunicación con la API.
- `frontend/src/modules/plantillas/components/`: vista de documento y formulario dinámico.
- `frontend/src/modules/plantillas/index.jsx`: pantalla principal del módulo.

Los módulos existentes de autenticación, clientes, expedientes y archivos siguen funcionando bajo la capa inicial `backend/app`. La conexión central se reexporta desde `backend/app/db.py` para mantener compatibilidad.

## Endpoints

Todos requieren autenticación y están limitados a la organización del usuario:

- `GET /api/templates`: listar plantillas.
- `POST /api/templates`: importar una plantilla DOCX.
- `GET /api/templates/{template_id}`: obtener detalle, bloques y campos.
- `POST /api/templates/{template_id}/fields`: crear campo a partir de una selección.
- `PATCH /api/templates/{template_id}/fields/{field_id}`: actualizar etiqueta, tipo, obligatoriedad o ayuda.
- `DELETE /api/templates/{template_id}/fields/{field_id}`: eliminar un campo.
- `POST /api/templates/{template_id}/generate`: completar los campos y generar un DOCX.
- `GET /api/templates/{template_id}/submissions`: consultar el historial de generación.
- `GET /api/templates/submissions/{submission_id}/download`: descargar un documento generado.

## Modelo de selección

Cada campo conserva:

- Identificador estructural del párrafo o celda.
- Rango de caracteres dentro del texto lógico.
- Texto seleccionado exacto.
- Contexto anterior y posterior.
- Clave y etiqueta.
- Tipo de dato y obligatoriedad.

El backend comprueba la selección contra el DOCX original al crear el campo y vuelve a comprobarla al generar. Las selecciones solapadas se rechazan. Al reemplazar varios campos del mismo párrafo se procesan de derecha a izquierda para no desplazar los rangos que faltan.

Si el texto ya no coincide con la selección guardada, la generación falla con un conflicto. No se sustituye una coincidencia aproximada.

## Límites actuales

Esta es una primera entrega funcional, no un editor completo de Microsoft Word.

- Se permite seleccionar texto normal en párrafos del cuerpo y dentro de celdas de tablas.
- La selección debe permanecer dentro de un único párrafo/celda.
- Los párrafos con saltos u objetos de Word que no puedan mapearse de forma segura se muestran como solo lectura.
- Encabezados, pies de página, cuadros de texto, formas, SmartArt, comentarios, control de cambios, notas al pie y otros componentes avanzados todavía no son seleccionables.
- Los campos vinculados generan valores de una sola línea.
- La vista previa del navegador es una representación de lectura del texto, no una réplica visual exacta de Word.
- El motor no convierte archivos DOC antiguos a DOCX.
- No se ejecutan macros ni contenido incrustado.

El paquete DOCX original se valida como ZIP/XML, se limita por tamaño y cantidad de componentes, y se almacena bajo el directorio privado de la organización. La descarga de generados también comprueba el alcance de organización.

## Pruebas

Se añaden pruebas que cubren:

- Importación y lectura de una plantilla.
- Selección que atraviesa varios runs con distinto formato.
- Creación del campo.
- Generación y descarga de un DOCX completado.
- Conservación de texto no vinculado.
- Aislamiento entre organizaciones.
- Rechazo de archivos que no son DOCX válidos.

Ejecutar desde la raíz del repositorio:

```powershell
python -m pytest backend/tests
```

## Siguientes mejoras del motor

1. Vista previa paginada y más fiel al documento Word.
2. Vinculación de texto en encabezados y pies de página.
3. Versionado de plantillas y revalidación de campos cuando cambie el original.
4. Soporte para campos repetidos y bloques/tablas repetibles.
5. Edición completa de la definición de campos desde la interfaz.
6. Pruebas visuales de regresión con documentos reales de Word y LibreOffice.
7. Formularios guardados como borradores y reutilización de datos por expediente.

## Estado de Gemini

La variable `GEMINI_API_KEY` continúa siendo opcional. Esta entrega no integra todavía extracción asistida con Gemini; primero se construye el flujo manual de plantillas y formularios, que debe funcionar sin IA.
