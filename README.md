# DocuFlow

DocuFlow es una aplicación web para organizar clientes, expedientes, archivos y plantillas documentales. Esta versión incorpora el primer flujo funcional de plantillas DOCX: importar un Word, seleccionar fragmentos de texto, convertirlos en campos, generar un formulario y descargar una copia completada. Sigue siendo una versión temprana y no debe considerarse lista para producción.

## Qué incluye esta primera versión

- Registro e inicio de sesión.
- Creación de un espacio de trabajo por cuenta.
- Aislamiento de clientes, expedientes y archivos por organización en la API.
- Alta y consulta de clientes.
- Creación y listado de expedientes por cliente.
- Carga y descarga autenticada de archivos PDF, DOCX, XLSX, JPG, PNG y TXT.
- Importación y biblioteca de plantillas Word DOCX por organización.
- Selección de texto de párrafos y celdas de tablas para definir campos.
- Formularios dinámicos generados a partir de los campos de una plantilla.
- Generación de copias DOCX con los fragmentos vinculados reemplazados y un historial básico.
- Persistencia local con SQLite por defecto.
- Compatibilidad de conexión con MySQL mediante DATABASE_URL.
- Interfaz React responsive.
- La aplicación funciona sin configurar Gemini; la IA todavía no está integrada en el flujo.

## Requisitos previos

- Python 3.11 o superior.
- Node.js 20.19+ o 22.12+ y npm. Vite documenta esos mínimos para las versiones actuales. [Guía oficial de Vite](https://vite.dev/guide/).

## 1. Descargar el proyecto

[Descargar DocuFlow — implementación MVP](https://github.com/neiton20/docuflow/archive/refs/heads/implementation/mvp-foundation.zip)

Descomprime el archivo en una carpeta de tu computadora.

## 2. Configurar el backend (Windows PowerShell)

Abre una terminal en la carpeta raíz de DocuFlow:

~~~powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item backend/.env.example backend/.env
~~~

Si PowerShell bloquea la activación del entorno, ejecuta en esa terminal:

~~~powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
~~~

Abre backend/.env. Para comenzar puedes dejar SQLite, que no requiere instalar MySQL. Cambia SECRET_KEY por una cadena aleatoria larga. Deja GEMINI_API_KEY vacío si aún no vas a usar IA.

Inicia el backend desde la **raíz del repositorio**:

~~~powershell
uvicorn backend.main:app --reload
~~~

La API estará en http://127.0.0.1:8000 y su documentación interactiva en http://127.0.0.1:8000/docs.

## 3. Configurar el frontend

Abre una segunda terminal en la carpeta raíz del proyecto:

~~~powershell
cd frontend
npm install
npm run dev
~~~

Abre la dirección que muestre Vite, normalmente http://127.0.0.1:5173.

## 4. Linux / macOS

Desde la raíz del proyecto:

~~~bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
cp backend/.env.example backend/.env
uvicorn backend.main:app --reload
~~~

En otra terminal:

~~~bash
cd frontend
npm install
npm run dev
~~~

## Base de datos

La configuración inicial utiliza SQLite y crea las tablas al arrancar. El archivo local se guarda en backend/storage/docuflow.db (salvo que DATABASE_URL indique otra ubicación).

Para MySQL, crea previamente una base de datos vacía llamada docuflow con codificación utf8mb4 y configura en backend/.env:

~~~dotenv
DATABASE_URL=mysql+pymysql://USUARIO:CONTRASENA@localhost:3306/docuflow?charset=utf8mb4
~~~

Si la contraseña contiene caracteres especiales, codifícala para URL. No compartas ni subas el archivo .env.

## Comandos útiles

Backend (con el entorno virtual activado y desde la raíz):

~~~powershell
uvicorn backend.main:app --reload
python -m pytest backend/tests
~~~

Frontend (desde frontend/):

~~~powershell
npm run dev
npm run build
npm run preview
~~~

## Estado y límites conocidos

El flujo inicial de plantillas funciona con documentos DOCX que contengan texto normal en párrafos del cuerpo o celdas de tablas. La vista del navegador es una representación de lectura, no una réplica paginada de Word. No se admiten todavía selecciones que atraviesen párrafos, encabezados, pies, cuadros de texto, formas, SmartArt, comentarios, control de cambios ni otros elementos avanzados. Los campos generan valores de una sola línea.

La integración de Gemini, OCR, extracción de datos y revisión de fuentes todavía no está implementada. La variable GEMINI_API_KEY es opcional y no es necesaria para probar plantillas y formularios.

La aplicación sigue siendo una base de desarrollo. Antes de usarla con documentos confidenciales o exponerla a Internet hacen falta migraciones de base de datos, endurecimiento de sesiones y permisos, política de copias de seguridad y retención, validación de archivos más completa, pruebas de seguridad y pruebas de fidelidad con plantillas reales.

Consulta docs/IMPLEMENTACION_PLANTILLAS.md para el alcance técnico implementado y docs/PLAN_DESARROLLO.md para las siguientes etapas.
