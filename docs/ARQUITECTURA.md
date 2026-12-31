# Arquitectura inicial

**Estado:** propuesta de arquitectura para validar antes de implementar. No es todavía un diseño técnico definitivo.

## 1. Principios

1. Separar organizaciones y sus datos desde el modelo de dominio.
2. Mantener una única fuente de verdad para los datos revisados del expediente.
3. Tratar originales, datos extraídos, correcciones y documentos generados como elementos relacionados pero distintos.
4. Mantener la IA como servicio opcional y reemplazable.
5. Separar la lógica documental del proveedor de IA y del mecanismo de almacenamiento.
6. Validar permisos en el backend en cada operación.
7. Evitar complejidad prematura: construir un monolito modular antes de considerar microservicios.

## 2. Vista general

```text
Navegador
   |
   v
Frontend React
   |
   v
API FastAPI
   |
   +---- Módulos de negocio
   |       organizaciones y usuarios
   |       clientes y expedientes
   |       documentos y archivos
   |       plantillas y campos
   |       formularios
   |       extracción
   |       validaciones
   |       generación
   |       historial
   |
   +---- MySQL
   |
   +---- Almacenamiento de archivos
   |
   +---- Adaptador de IA (opcional)
```

La API y el procesamiento de archivos pueden ejecutarse inicialmente en un mismo servidor. Las tareas pesadas podrán separarse en procesos de trabajo cuando el volumen lo justifique.

## 3. Modelo conceptual

Relaciones principales propuestas:

```text
Organización
 ├── Usuarios y roles
 ├── Clientes
 │    └── Expedientes
 │         ├── Participantes
 │         ├── Documentos originales
 │         ├── Datos del expediente
 │         ├── Formularios y revisiones
 │         └── Documentos generados
 ├── Plantillas
 │    └── Definiciones de campos
 └── Configuración e historial
```

Un expediente pertenece a un cliente y a una organización. Un cliente puede tener varios expedientes. Una plantilla pertenece a una organización o a una biblioteca global controlada; esta última opción requiere diseño adicional.

No asumir que un cliente es global entre organizaciones: el aislamiento por despacho es prioritario.

## 4. Estructura de carpetas propuesta

```text
docuflow/
├── frontend/
│   └── src/
│       ├── app/
│       ├── modules/
│       │   ├── organizaciones/
│       │   ├── usuarios/
│       │   ├── clientes/
│       │   ├── expedientes/
│       │   ├── documentos/
│       │   ├── plantillas/
│       │   ├── campos/
│       │   ├── formularios/
│       │   ├── extraccion/
│       │   ├── validaciones/
│       │   └── generacion/
│       ├── shared/
│       └── assets/
├── backend/
│   └── app/
│       ├── core/
│       ├── modules/
│       │   ├── organizaciones/
│       │   ├── usuarios/
│       │   ├── clientes/
│       │   ├── expedientes/
│       │   ├── documentos/
│       │   ├── plantillas/
│       │   ├── campos/
│       │   ├── formularios/
│       │   ├── extraccion/
│       │   ├── validaciones/
│       │   └── generacion/
│       ├── integrations/
│       └── shared/
├── database/
├── storage/
├── infrastructure/
├── scripts/
├── tests/
└── docs/
```

La estructura es orientativa. Se ajustará cuando se definan las entidades, dependencias y límites reales de cada módulo.

## 5. Responsabilidades

### Frontend
- Navegación y espacios de trabajo.
- Gestión de clientes y expedientes.
- Interfaz de carga y revisión documental.
- Editor/configurador de plantillas.
- Formularios y revisión de validaciones.
- Vista previa y descarga de resultados.

### Backend
- Autenticación y autorización.
- Reglas de negocio y aislamiento multi-organización.
- Persistencia y ciclo de vida de archivos.
- Gestión de plantillas y correspondencia de campos.
- Orquestación de extracción y revisión.
- Validaciones y generación documental.
- Historial y auditoría.

### MySQL
Almacena entidades, relaciones, permisos, definiciones de campos, valores estructurados, estados de procesamiento y metadatos de archivos. No se recomienda guardar grandes binarios directamente en tablas como estrategia inicial.

### Almacenamiento
Los archivos se guardan en una ubicación controlada por el servidor del despacho. La base de datos conserva metadatos y referencias internas, no rutas arbitrarias proporcionadas por el navegador.

### IA
Un adaptador desacoplado recibe únicamente los archivos y datos autorizados. Devuelve resultados estructurados con referencias a la fuente y, cuando sea posible, indicadores de confianza. La revisión humana decide qué valores pasan a ser datos aceptados del expediente.

## 6. Seguridad multi-tenant

- Toda entidad de negocio debe estar asociada a una organización, directa o indirectamente.
- El backend obtiene la organización autorizada desde la identidad y el contexto de sesión; no confía en un identificador de organización enviado libremente por el cliente.
- Las consultas, actualizaciones, descargas y eliminaciones deben aplicar el alcance de organización.
- Las rutas de archivos no deben permitir acceder a archivos de otra organización.
- Las pruebas deben intentar acceso cruzado entre organizaciones.
- Las tareas asíncronas deben conservar y verificar el contexto de organización.
- Las acciones sensibles deben quedar registradas.

## 7. Procesamiento documental

Flujo lógico recomendado:

1. Registrar el archivo y validar formato/tamaño.
2. Guardar el original según la política de retención.
3. Crear una tarea de procesamiento.
4. Extraer texto y datos mediante herramientas apropiadas al formato.
5. Asociar cada resultado con su fuente.
6. Aplicar reglas de validación y detectar contradicciones.
7. Presentar resultados para revisión humana.
8. Persistir los valores confirmados.
9. Usar esos valores para generar documentos.

El procesamiento pesado debe poder ejecutarse fuera del ciclo de petición HTTP. La tecnología concreta de cola y trabajador queda pendiente.

## 8. Generación de Word

El motor de generación debe separar:
- Definición de plantilla.
- Mapeo entre campos y ubicaciones del documento.
- Datos confirmados del expediente.
- Renderizado del documento final.

La preservación de formato es un riesgo técnico importante. Debe hacerse una prueba de concepto temprana con archivos DOCX reales que contengan estilos, tablas, encabezados, pies, imágenes y campos repetidos antes de comprometer el diseño del editor.

## 9. Despliegue

El objetivo inicial es una aplicación web alojada en una computadora o servidor propio del despacho y accesible desde varios dispositivos. Esto requiere definir cómo se ofrece acceso seguro en la red local o desde fuera de ella.

No se ha elegido todavía sistema operativo de servidor, proxy, dominio, certificados, estrategia de actualización, copias de seguridad ni mecanismo de acceso remoto.
