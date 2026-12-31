# Instalación local de DocuFlow

La guía principal de instalación está en el README. Esta nota recoge las decisiones para el primer arranque:

- El comando de backend se ejecuta desde la raíz: uvicorn backend.main:app --reload.
- El frontend se inicia desde frontend/ con npm run dev.
- SQLite es la base de datos predeterminada para que el primer arranque no dependa de instalar MySQL.
- backend/.env contiene la configuración privada local y no debe subirse a Git.
- Gemini es opcional y no es necesario para registrar clientes, crear expedientes ni adjuntar archivos.

La creación automática de tablas está limitada a esta etapa de desarrollo. Antes de desplegar o actualizar una instalación con datos reales se incorporarán migraciones versionadas.
