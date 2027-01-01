# Arquitectura inicial

**Estado:** monolito modular en evolución. La estructura descrita distingue el código heredado de la nueva organización por módulos funcionales. El módulo Plantillas ya utiliza el patrón modular.

## 1. Principios

1. Separar organizaciones y sus datos desde el modelo de dominio.
2. Mantener una única fuente de verdad para los datos revisados del expediente.
3. Tratar originales, datos extraídos, correcciones y documentos generados como elementos relacionados pero distintos.
4. Mantener la IA como servicio opcional y reemplazable.
5. Separar la lógica documental del proveedor de IA y del mecanismo de almacenamiento.
6. Validar permisos en el backend en cada operación.
7. Evitar complejidad prematura: construir un monolito modular antes de considerar microservicios.
8. Diseñar puntos de extensión claros para que el crecimiento no obligue a reescribir el núcleo.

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
   +---- Adaptadores externos
           Gemini (IA inicial, opcional)
```

La API y el procesamiento pueden ejecutarse inicialmente en un mismo servidor. Las tareas pesadas tendrán una interfaz de ejecución que permita moverlas a un trabajador independiente cuando el volumen lo justifique. No se desplegarán microservicios en el MVP.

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
├── backend/
│   ├── app/
│   │   ├── core/                 # Configuración actual
│   │   ├── routers/              # Routers iniciales heredados
│   │   ├── models.py             # Modelos iniciales compartidos
│   │   ├── schemas.py
│   │   ├── security.py
│   │   └── main.py               # Composición de la API
│   ├── database/
│   │   └── database.py           # Engine, Base y sesiones compartidas
│   ├── modulos/
│   │   └── plantillas/
│   │       ├── models.py
│   │       ├── router.py
│   │       ├── schemas.py
│   │       └── services.py
│   ├── tests/
│   └── main.py
├── frontend/
│   └── src/
│       ├── modules/
│       │   └── plantillas/
│       │       ├── api/
│       │       ├── components/
│       │       ├── index.jsx
│       │       └── Plantillas.css
│       ├── App.jsx                # Shell inicial; migración progresiva pendiente
│       ├── api.js
│       └── styles.css
├── docs/
└── requirements.txt
```

Esta es la estructura real tras incorporar el primer módulo organizado con el patrón que utiliza el repositorio de referencia: cada módulo de backend agrupa `models.py`, `router.py`, `schemas.py` y `services.py`; el frontend agrupa API, componentes y pantalla dentro de `src/modules/<módulo>/`. Los módulos heredados de autenticación, clientes, expedientes y archivos siguen temporalmente en `backend/app`; podrán migrarse uno por uno, sin romper sus rutas ni contratos. No crear carpetas vacías para funcionalidades aún inexistentes.

## 5. Responsabilidades

### Frontend
- Navegación y espacios de trabajo.
- Gestión de clientes y expedientes.
- Interfaz de carga y revisión documental.
- Editor/configurador de plantillas.
- Formularios y revisión de validaciones.
- Vista previa y descarga de resultados.
- Nunca contiene credenciales de Gemini ni llama directamente a la API de IA.

### Backend
- Autenticación y autorización.
- Reglas de negocio y aislamiento multi-organización.
- Persistencia y ciclo de vida de archivos.
- Gestión de plantillas y correspondencia de campos.
- Orquestación de extracción y revisión.
- Validaciones y generación documental.
- Historial y auditoría.
- Acceso a proveedores externos mediante adaptadores del lado del servidor.

### Base de datos
SQLite es la configuración local inicial. SQLAlchemy centraliza el engine, la sesión y el `Base` en `backend/database/database.py`; los metadatos se guardan en la base y los documentos binarios permanecen en almacenamiento de archivos. La configuración admite una URL MySQL mediante `DATABASE_URL`, pero el despliegue MySQL y las migraciones todavía deben completarse antes de producción.

### Almacenamiento
Los archivos se guardan en una ubicación controlada por el servidor del despacho. La base de datos conserva metadatos y referencias internas, no rutas arbitrarias proporcionadas por el navegador.

### IA y Gemini

Gemini será el primer proveedor de IA, pero no debe quedar acoplado a la lógica de expedientes o documentos.

- La integración vive en el backend, dentro de un adaptador propio.
- La credencial se lee desde la variable de entorno `GEMINI_API_KEY`.
- El archivo local `backend/.env` no se versiona.
- El repositorio contiene únicamente `backend/.env.example`, sin secretos.
- El frontend nunca recibe la clave.
- La capa de extracción define el formato de entrada y salida que espera DocuFlow; el adaptador traduce ese contrato a la API de Gemini.
- Si más adelante se cambia de modelo o proveedor, se sustituye el adaptador sin rehacer formularios, expedientes ni validaciones.
- La IA propone valores y referencias de origen; las reglas del backend y la revisión humana determinan qué datos quedan confirmados.
- Si Gemini no está configurado o falla, el flujo manual sigue disponible.

La clave debe tratarse como contraseña: no subirla a GitHub, no incluirla en logs y limitar su uso al servidor.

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

El procesamiento pesado debe poder ejecutarse fuera del ciclo de petición HTTP. En el MVP puede comenzar con ejecución sencilla y controlada; la cola y los trabajadores independientes se incorporarán cuando la carga lo justifique.

## 8. Motor de plantillas DOCX

El riesgo técnico central es permitir selección de texto y generación sin destruir el formato del Word original.

La estrategia propuesta es conservar el DOCX original y modificar únicamente los nodos XML necesarios dentro de una copia del paquete. `python-docx` servirá como apoyo para inspección y utilidades; una capa controlada con OOXML/lxml gestionará las selecciones y reemplazos que requieran precisión. No se reconstruirá el documento completo desde cero.

Cada vinculación deberá guardar una referencia estructural a la ubicación, rango de texto, contexto y versión de plantilla. Si el documento cambia y la ubicación ya no puede resolverse inequívocamente, se pedirá revisar la vinculación en lugar de sustituir una coincidencia aproximada.

Esta estrategia tiene una primera implementación funcional en `backend/modulos/plantillas/services.py`. Actualmente se admiten selecciones dentro de un único párrafo de texto normal en el cuerpo o dentro de una celda de tabla. Se guarda el identificador estructural y el rango exacto, se valida el texto original y se reemplaza en una copia del DOCX procesando campos de derecha a izquierda. El original se conserva. Encabezados, pies, cuadros de texto, formas, SmartArt y componentes avanzados todavía no son seleccionables. Los párrafos cuya estructura no puede mapearse de forma segura se muestran como solo lectura. Los límites y pruebas están documentados en [Implementación de plantillas](IMPLEMENTACION_PLANTILLAS.md).

La evaluación, los límites y los criterios de aprobación están en [Motor de plantillas DOCX](MOTOR_DOCX.md).

## 9. Despliegue

El objetivo inicial es una aplicación web alojada en una computadora o servidor propio del despacho y accesible desde varios dispositivos. Esto requiere definir cómo se ofrece acceso seguro en la red local o desde fuera de ella.

No se ha elegido todavía sistema operativo de servidor, proxy, dominio, certificados, estrategia de actualización, copias de seguridad ni mecanismo de acceso remoto.

## 10. Configuración y secretos

- Las variables de entorno se cargan en el backend.
- `GEMINI_API_KEY` es opcional para permitir el modo manual.
- Las credenciales de base de datos y otros secretos también se configurarán por entorno, nunca en el repositorio.
- Los valores de ejemplo deben ser ficticios y no funcionales.
- En producción, los secretos se configuran en el entorno del servidor o en un gestor de secretos; no se distribuyen en el frontend ni en imágenes públicas.
