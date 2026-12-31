# Decisiones técnicas y preguntas abiertas

Este documento evita que una recomendación se convierta accidentalmente en un requisito aprobado. Actualizarlo cuando se tome una decisión.

## Decisiones confirmadas

| Tema | Decisión |
|---|---|
| Producto | Plataforma web de automatización y gestión documental |
| Público inicial | Contadores revisores/aprobadores y asistentes contables |
| Alcance organizativo | Preparado para varios despachos |
| Frontend | React |
| Backend | FastAPI |
| Base de datos | MySQL |
| Acceso | Web desde varios dispositivos |
| Almacenamiento inicial | Computadora o servidor propio del despacho |
| Entradas seleccionadas | XLSX, DOCX, JPG/PNG y documentos escaneados |
| Salida seleccionada | DOCX editable |
| Descarga | Vista previa y ZIP |
| IA | Opcional, con alternativa manual y revisión humana |
| Proveedor inicial de IA | Gemini |
| Variable de entorno | `GEMINI_API_KEY`, solo en backend |
| Datos | El usuario decide qué conservar |

## Recomendaciones actuales

Estas propuestas son razonables para el diseño, pero deben validarse:

1. **Monolito modular:** comenzar con un backend FastAPI organizado por módulos, no microservicios.
2. **Organización como límite de seguridad:** cada despacho es un tenant aislado.
3. **Cliente y expediente separados:** un cliente puede tener múltiples expedientes; cada expediente reúne los documentos y datos de un proceso.
4. **Archivos fuera de MySQL:** guardar binarios en almacenamiento controlado y metadatos/referencias en la base de datos.
5. **IA desacoplada:** integrar Gemini inicialmente mediante un adaptador para poder cambiar de proveedor y mantener el flujo manual.
6. **Procesamiento asíncrono:** extraer y procesar archivos fuera de las peticiones web cuando el volumen lo requiera.
7. **Historial no destructivo:** conservar versiones y trazabilidad de cambios en datos y plantillas.
8. **Motor DOCX basado en OOXML:** conservar el original y modificar una copia del paquete DOCX a nivel de XML, usando python-docx como apoyo y lxml para operaciones precisas. Esta estrategia está pendiente de aprobar una prueba de concepto antes de implementarse.

## Configuración de Gemini

La credencial se leerá desde `GEMINI_API_KEY` en el entorno del backend. El archivo local será `backend/.env`; el repositorio incluirá solamente `backend/.env.example` con un valor de ejemplo. La clave real nunca se sube a GitHub ni se envía al navegador.

Gemini será opcional: si no existe la variable o el proveedor no está disponible, la captura manual debe seguir funcionando.

## Preguntas pendientes antes de implementar las áreas afectadas

### Producto y alcance
- ¿DocuFlow será el nombre definitivo?
- ¿PDF se admite como entrada? ¿Se requiere PDF digital, escaneado o ambos?
- ¿PDF será salida en una versión posterior?
- ¿Qué tipos concretos de documentos contables serán los primeros procesos de demostración?
- ¿Se permite que una cuenta individual cree un espacio personal antes de pertenecer a un despacho?

### Plantillas DOCX
- ¿Qué nivel de fidelidad es obligatorio para tablas, encabezados, pies, imágenes, saltos de sección, numeración y estilos?
- ¿Se permitirá editar el documento generado dentro de DocuFlow o mediante Word/LibreOffice externo?
- ¿Cómo se resolverán plantillas con controles, campos existentes o contenido complejo?
- ¿Qué debe ocurrir cuando una plantilla cambie y una vinculación ya no pueda localizarse con certeza?

### Campos y formularios
- ¿Las listas/opciones y los campos calculados entran en una versión posterior?
- ¿Cómo se manejarán campos repetibles, dependientes y colecciones de participantes?
- ¿Qué cambios en un dato deben actualizar documentos ya generados y cuáles requieren una nueva versión?

### IA y privacidad
- ¿Qué modelo de Gemini se utilizará inicialmente?
- ¿Qué archivos o campos pueden enviarse a Gemini y bajo qué consentimiento por organización?
- ¿Qué ocurre cuando la extracción no tiene confianza suficiente o hay dos fuentes contradictorias?
- ¿Qué límites de uso y presupuesto se aplicarán para evitar consumo inesperado?

### Seguridad y operación
- ¿Qué roles y permisos exactos necesita el primer piloto?
- ¿El servidor propio será accesible solo en red local o también desde Internet?
- ¿Qué política de backups, restauración, retención y borrado se necesita?
- ¿Cómo se actualizará la aplicación instalada en cada despacho?
- ¿Qué sistema operativo y recursos mínimos tendrá el servidor?

### Infraestructura
- ¿Se requiere cola de tareas desde el primer piloto o basta inicialmente con un trabajador sencillo?
- ¿Qué mecanismo de almacenamiento local se utilizará?
- ¿Cómo se manejarán archivos temporales y su eliminación?
- ¿Qué límites de tamaño, concurrencia y almacenamiento se establecerán?

## Riesgos técnicos que deben probarse temprano

1. Preservación de formato al modificar DOCX.
2. Aislamiento de datos y archivos entre despachos.
3. Seguridad de cargas y descargas.
4. Coste, privacidad y calidad variable de extracción mediante IA.
5. Recuperación ante pérdida o corrupción del almacenamiento.
6. Acceso seguro a la aplicación desde varios dispositivos.

## Registro de cambios

Añadir cada decisión con fecha, contexto, opciones consideradas, decisión y consecuencias. No borrar decisiones anteriores sin dejar rastro.
