# Modelo de datos inicial

**Estado:** propuesta conceptual para el MVP. No es todavía el esquema SQL definitivo. Su objetivo es ordenar el dominio y evitar que la implementación mezcle clientes, expedientes, archivos, plantillas y valores extraídos.

## 1. Reglas del modelo

1. Una organización representa un despacho y es el límite principal de aislamiento.
2. Un cliente puede tener varios expedientes.
3. Un expediente agrupa el trabajo de un proceso documental concreto.
4. Los archivos originales no se confunden con los datos extraídos ni con los documentos generados.
5. Los datos aceptados del expediente son independientes de la respuesta bruta de Gemini.
6. Las plantillas y sus versiones se conservan separadas de los expedientes que las utilizan.
7. Cada dato extraído debe poder vincularse con su fuente cuando esa información esté disponible.
8. No crear entidades para funcionalidades futuras hasta que exista un caso de uso real.

## 2. Relaciones principales

```text
Usuario
  └── Membresía ── Organización
                       ├── Clientes
                       │    └── Expedientes
                       │         ├── Participantes
                       │         ├── Archivos
                       │         │    └── Procesamientos / Extracciones
                       │         ├── Valores del expediente
                       │         ├── Revisiones
                       │         └── Generaciones
                       │              └── Documentos generados
                       ├── Plantillas
                       │    └── Versiones
                       │         ├── Campos
                       │         └── Vinculaciones campo-plantilla
                       └── Historial de auditoría
```

## 3. Entidades del núcleo

### Organización

Representa un despacho o espacio de trabajo.

Campos conceptuales:
- Identificador.
- Nombre.
- Estado.
- Fecha de creación y actualización.

### Usuario

Representa una persona con acceso a DocuFlow.

Campos conceptuales:
- Identificador.
- Correo y datos de autenticación.
- Nombre visible.
- Estado.
- Fechas de creación y último acceso.

### Membresía

Relaciona un usuario con una organización.

Campos conceptuales:
- Identificador.
- Organización.
- Usuario.
- Rol asignado.
- Estado de la membresía.

La membresía permite que una misma cuenta pueda pertenecer a más de un despacho en el futuro sin duplicar la identidad del usuario. Los permisos se comprobarán en el backend.

### Cliente

Representa a la persona o entidad para la que el despacho prepara documentos.

Campos conceptuales:
- Identificador.
- Organización propietaria.
- Tipo de cliente.
- Nombre o razón social.
- Identificadores de contacto o fiscales que el despacho decida guardar.
- Estado.
- Fechas de creación y actualización.

No se comparte automáticamente un cliente entre organizaciones.

### Expediente

Representa un proceso documental de un cliente.

Campos conceptuales:
- Identificador.
- Organización propietaria.
- Cliente.
- Tipo o categoría de proceso.
- Nombre o referencia.
- Estado.
- Fechas relevantes.
- Usuario responsable, si aplica.

Un cliente puede tener varios expedientes. Los documentos y valores propios de un proceso se relacionan con el expediente, no directamente con todos los procesos del cliente.

### Participante del expediente

Permite registrar otras personas o entidades que intervienen en un expediente.

Campos conceptuales:
- Identificador.
- Expediente.
- Tipo de participante o rol.
- Referencia al cliente u otra entidad, cuando corresponda.
- Datos descriptivos mínimos si no existe una entidad reutilizable.

Esta entidad debe mantenerse sencilla en el MVP; no construir todavía un sistema genérico complejo de relaciones.

## 4. Archivos y extracción

### Archivo

Registra cualquier archivo incorporado o generado.

Campos conceptuales:
- Identificador.
- Organización y expediente.
- Tipo de archivo: original, plantilla, adjunto o generado.
- Nombre original.
- Tipo MIME y tamaño.
- Clave interna de almacenamiento.
- Huella/hash para detectar cambios o duplicados.
- Usuario que lo incorporó.
- Fecha y estado.

El binario vive en el almacenamiento de archivos. La base de datos guarda metadatos y una clave interna; nunca una ruta libre suministrada por el navegador.

### Proceso de extracción

Representa un intento de lectura o extracción de un archivo.

Campos conceptuales:
- Identificador.
- Archivo de origen.
- Proveedor y modelo usados.
- Estado: pendiente, procesando, completado o fallido.
- Fecha de inicio y finalización.
- Metadatos técnicos y error controlado, si existe.

### Resultado extraído

Representa un valor propuesto por OCR, Gemini u otro mecanismo.

Campos conceptuales:
- Identificador.
- Proceso de extracción.
- Campo al que se propone asociar, si se conoce.
- Valor propuesto en formato estructurado.
- Texto de origen o referencia al fragmento/página, si está disponible.
- Confianza, si el proveedor la devuelve.
- Estado de revisión: pendiente, aceptado, corregido o rechazado.
- Usuario y fecha de revisión.

La respuesta original del proveedor debe conservarse solo cuando sea necesario y con una política de retención definida. No registrar archivos sensibles ni respuestas completas en logs.

## 5. Campos y valores

### Definición de campo

Describe un dato que puede reutilizarse en formularios y plantillas.

Campos conceptuales:
- Identificador.
- Organización propietaria.
- Nombre interno estable.
- Etiqueta visible.
- Tipo: texto, número/moneda, fecha o adjunto en el alcance inicial.
- Reglas básicas de validación.
- Estado activo/inactivo.

Los campos se identifican mediante un ID estable; cambiar la etiqueta no debe romper las vinculaciones de plantillas.

### Valor del expediente

Guarda el valor vigente de un campo para un expediente.

Campos conceptuales:
- Identificador.
- Expediente.
- Definición de campo.
- Valor estructurado.
- Estado de confirmación.
- Fuente asociada, cuando exista.
- Usuario y fecha de última modificación.

No guardar únicamente el resultado de Gemini como dato definitivo. El valor confirmado por el usuario debe ser la fuente que consuman formularios y generación.

El diseño debe permitir historial de cambios sin duplicar innecesariamente el valor vigente. La estrategia exacta de versionado se definirá antes de implementar.

## 6. Plantillas y generación

### Plantilla

Representa una plantilla reutilizable dentro de una organización.

Campos conceptuales:
- Identificador.
- Organización propietaria.
- Nombre y descripción.
- Tipo documental.
- Estado.
- Fechas de creación y actualización.

### Versión de plantilla

Cada cambio importante crea una versión identificable de la plantilla.

Campos conceptuales:
- Identificador.
- Plantilla.
- Número de versión.
- Archivo DOCX de origen asociado.
- Estado y fecha.
- Usuario que creó la versión.

Un expediente debe poder indicar qué versión de plantilla utilizó para generar un documento, de modo que los cambios futuros no alteren el historial.

### Vinculación de campo

Relaciona un campo con una o varias ubicaciones dentro de una versión de plantilla.

Campos conceptuales:
- Identificador.
- Versión de plantilla.
- Definición de campo.
- Identificador técnico de ubicación dentro del DOCX.
- Orden o repetición, cuando aplique.

La representación exacta de una ubicación dentro de DOCX queda pendiente de una prueba técnica. No asumir que un simple índice de párrafo será estable al editar el documento.

### Generación

Registra una ejecución de generación documental.

Campos conceptuales:
- Identificador.
- Expediente.
- Usuario que solicitó la generación.
- Estado.
- Fecha.
- Referencia a la versión de plantilla utilizada.
- Resultado o error controlado.

### Documento generado

Relaciona el resultado de una generación con el archivo creado.

Campos conceptuales:
- Identificador.
- Generación.
- Archivo generado.
- Nombre de salida.
- Tipo de documento.
- Versión de plantilla usada.

## 7. Auditoría

### Evento de auditoría

Registra operaciones relevantes, por ejemplo:
- Inicio de sesión y cambios de acceso.
- Creación o modificación de clientes y expedientes.
- Incorporación, descarga o eliminación de archivos.
- Aceptación o corrección de datos extraídos.
- Cambios en plantillas.
- Generación y descarga de documentos.

Campos conceptuales:
- Identificador.
- Organización.
- Usuario o actor.
- Tipo de acción.
- Tipo e identificador del recurso afectado.
- Fecha.
- Metadatos mínimos no sensibles.

No almacenar contraseñas, claves API ni contenido completo de documentos en auditoría.

## 8. Reglas de integridad y aislamiento

- Toda consulta debe limitarse a la organización autorizada.
- Las relaciones entre expediente, cliente y organización deben comprobarse en backend y base de datos cuando sea posible.
- Un archivo no puede asociarse a un expediente de otra organización.
- Una plantilla no puede vincular campos pertenecientes a otra organización.
- Una generación debe utilizar datos y plantillas accesibles para la misma organización.
- Las claves internas de archivos no deben permitir deducir rutas del sistema.
- Las pruebas automatizadas deben cubrir accesos cruzados entre dos organizaciones.

## 9. Qué no modelar todavía

No crear tablas específicas para marketplace, facturación SaaS, firmas electrónicas, automatizaciones visuales, conectores externos, chat, notificaciones multicanal o sincronización offline avanzada. El diseño modular permitirá agregarlas cuando el producto lo necesite.

## 10. Próxima validación

Antes de convertir este modelo en migraciones MySQL:

1. Dibujar el flujo real de un expediente de principio a fin.
2. Confirmar qué datos son propios del cliente y cuáles pertenecen solo a un expediente.
3. Probar cómo se localizan y reemplazan fragmentos en DOCX sin destruir formato.
4. Definir los roles mínimos y sus permisos.
5. Revisar las relaciones con pruebas de aislamiento multi-organización.

Solo después se definirá el esquema físico, índices, restricciones, tipos SQL y migraciones.
