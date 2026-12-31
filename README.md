# DocuFlow

> Nombre provisional del producto. La marca y el dominio todavía no están confirmados.

DocuFlow es una plataforma web de gestión y automatización documental. Su objetivo es ayudar a despachos y equipos a reutilizar información, completar documentos a partir de plantillas, detectar inconsistencias y generar entregables con menos trabajo manual.

## Primer contexto de uso

El primer público de trabajo será el de despachos contables: contadores que revisan o aprueban documentos y asistentes que preparan expedientes y documentación. El producto no debe quedar limitado al sector contable; ese entorno servirá para validar un motor documental reutilizable.

## Flujo principal previsto

1. Crear o abrir un expediente de un cliente.
2. Incorporar documentos y archivos de origen.
3. Extraer datos con IA opcional o introducirlos manualmente.
4. Revisar los datos, sus fuentes y las posibles contradicciones.
5. Completar un formulario común.
6. Validar la información.
7. Generar uno o varios documentos Word desde plantillas.
8. Revisar, descargar y decidir qué conservar en el expediente.

## Base tecnológica elegida para el MVP

- Frontend: React.
- Backend: Python con FastAPI.
- Base de datos: MySQL.
- IA inicial: Gemini, integrada exclusivamente desde el backend.
- Credencial de Gemini: variable de entorno `GEMINI_API_KEY`.
- Aplicación web accesible desde varios dispositivos.
- Almacenamiento en computadora o servidor propio del despacho.

La clave real nunca debe guardarse en Git, en el frontend ni en archivos compartidos. Usa `backend/.env.example` como referencia y crea `backend/.env` localmente. Ese archivo está excluido del control de versiones.

## Filosofía de arquitectura

El MVP será un **monolito modular**: una aplicación sencilla de desarrollar y desplegar, con límites claros entre módulos. No empezaremos con microservicios ni infraestructura compleja. Las tareas de extracción y generación tendrán interfaces que permitan ejecutarlas en trabajadores separados más adelante si el uso crece.

La arquitectura debe permitir añadir progresivamente más formatos, proveedores de IA, automatizaciones, integraciones, roles y despliegues sin convertir todo en una reescritura.

## Documentación

- [Requisitos del MVP](docs/REQUISITOS_MVP.md)
- [Arquitectura inicial](docs/ARQUITECTURA.md)
- [Modelo de datos inicial](docs/MODELO_DATOS.md)
- [Motor de plantillas DOCX](docs/MOTOR_DOCX.md)
- [Plan de desarrollo](docs/PLAN_DESARROLLO.md)
- [Decisiones técnicas y pendientes](docs/DECISIONES_TECNICAS.md)
- [Principios de UI/UX](docs/UI_UX.md)

## Estado del proyecto

**Fase actual: definición y diseño.** Este repositorio contiene documentación y configuración de ejemplo. Todavía no se ha iniciado la implementación funcional. Las propuestas marcadas como recomendación o pendiente no deben tratarse como decisiones aprobadas.

## Principio de alcance

El MVP debe ser pequeño en alcance, pero completo en utilidad: un despacho debe poder usarlo en un flujo real con varios clientes y expedientes, aunque inicialmente automatice solo un conjunto limitado de tipos documentales.
