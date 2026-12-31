# DocuFlow

DocuFlow es una aplicación web para organizar clientes, expedientes y archivos de trabajo documental. El proyecto está en desarrollo: esta rama contiene una **primera base ejecutable**, no todavía todas las funciones avanzadas descritas en los documentos de producto.

## Qué incluye esta primera versión

- Registro e inicio de sesión.
- Creación de un espacio de trabajo por cuenta.
- Aislamiento de clientes, expedientes y archivos por organización en la API.
- Alta y consulta de clientes.
- Creación y listado de expedientes por cliente.
- Carga y descarga autenticada de archivos PDF, DOCX, XLSX, JPG, PNG y TXT.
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
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r backend/requirements.txt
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
pip install -r backend/requirements.txt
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

La configuración inicial utiliza SQLite y crea las tablas al arrancar. El archivo local se guarda en backend/docuflow.db.

Para MySQL, crea previamente una base de datos vacía llamada docuflow con codificación utf8mb4 y configura en backend/.env:

~~~dotenv
DATABASE_URL=mysql+pymysql://USUARIO:CONTRASENA@localhost:3306/docuflow?charset=utf8mb4
~~~

Si la contraseña contiene caracteres especiales, codifícala para URL. No compartas ni subas el archivo .env.

## Comandos útiles

Backend (con el entorno virtual activado y desde la raíz):

~~~powershell
uvicorn backend.main:app --reload
pytest backend/tests
~~~

Frontend (desde frontend/):

~~~powershell
npm run dev
npm run build
npm run preview
~~~

## Estado y límites conocidos

Esta entrega es una base funcional para empezar a probar el flujo de trabajo. Todavía no implementa:

- Editor visual de plantillas con selección de texto.
- Motor de reemplazo DOCX listo para documentos reales complejos.
- Formularios dinámicos y campos reutilizables.
- Extracción OCR/Gemini, revisión de fuentes o detección de contradicciones.
- Generación de documentos desde plantillas ni exportación ZIP.
- Administración de usuarios/roles, invitaciones, recuperación de contraseña y auditoría completa.
- Migraciones de base de datos (el esquema actual se crea automáticamente para desarrollo).

La autenticación y el aislamiento básico están implementados, pero esta versión **no debe exponerse a Internet ni usarse con documentos confidenciales de clientes en producción**. Antes de producción hacen falta, entre otras cosas, migraciones, endurecimiento de sesiones y límites de acceso, política de copias de seguridad, validación del contenido real de archivos, pruebas de seguridad y revisión del motor DOCX.

Consulta docs/PLAN_DESARROLLO.md para la evolución prevista.
