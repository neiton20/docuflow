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
- Aplicación web accesible desde varios dispositivos.
- Almacenamiento en computadora o servidor propio del despacho.

Estas decisiones son el punto de partida, no una especificación cerrada de despliegue.

## Documentación

- [Requisitos del MVP](docs/REQUISITOS_MVP.md)
- [Arquitectura inicial](docs/ARQUITECTURA.md)
- [Plan de desarrollo](docs/PLAN_DESARROLLO.md)
- [Decisiones técnicas y pendientes](docs/DECISIONES_TECNICAS.md)
- [Principios de UI/UX](docs/UI_UX.md)

## Estado del proyecto

**Fase actual: definición y diseño.** Este repositorio comienza como documentación. No se ha iniciado la implementación ni se deben tratar las propuestas técnicas como decisiones aprobadas si están marcadas como recomendación o pendiente.

## Principio de alcance

El MVP debe ser pequeño en alcance, pero completo en utilidad: un despacho debe poder usarlo en un flujo real con varios clientes y expedientes, aunque inicialmente automatice solo un conjunto limitado de tipos documentales.
