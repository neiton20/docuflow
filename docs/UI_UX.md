# Principios de UI/UX

**Objetivo:** una interfaz profesional, clara y reconocible, diseñada alrededor del trabajo documental real. No usar una plantilla SaaS genérica como sustituto de una identidad de producto.

## 1. Principios

- El documento y su contenido son protagonistas.
- La interfaz debe sentirse moderna, profesional, intuitiva y rápida.
- Reducir pasos repetidos y evitar que el usuario tenga que introducir dos veces el mismo dato.
- Mostrar información densa con jerarquía visual, no ocultarla detrás de pantallas innecesarias.
- Mantener consistencia entre módulos.
- Dar prioridad a la legibilidad, accesibilidad y estados claros.
- La interfaz debe ser adaptable a distintos tamaños de pantalla y funcionar desde varios dispositivos.

## 2. Navegación

Propuesta inicial:
- Menú lateral persistente.
- Acceso claro a expedientes, clientes, documentos y plantillas.
- Contexto visible de organización y expediente actual.
- Acciones principales cerca del contenido al que afectan.
- Dashboard configurable en etapas posteriores; no debe retrasar los flujos esenciales.

## 3. Flujo de expediente

El usuario debe poder entender de un vistazo:
- Qué cliente y expediente está consultando.
- Qué documentos se han recibido.
- Qué datos están completos, pendientes o en conflicto.
- Qué revisiones faltan.
- Qué documentos se han generado.

La navegación debe permitir pasar del dato a su fuente y desde la fuente al expediente.

## 4. Configurador de plantillas

- Presentar el documento con la mayor fidelidad posible.
- Permitir seleccionar texto y asignarlo a un campo.
- Ofrecer un panel lateral para crear, buscar y configurar campos.
- Diferenciar claramente texto original, campos vinculados y valores de ejemplo.
- Evitar modificaciones destructivas del archivo original.
- Mostrar cuándo una plantilla contiene elementos que no pueden conservarse o editarse de forma fiable.

## 5. Formularios y revisión

- Combinar formulario único, secciones y campos dinámicos según el proceso.
- Agrupar campos por contexto.
- Identificar obligatorios y errores con claridad.
- Al seleccionar un dato extraído, permitir consultar su documento de origen.
- Diferenciar dato extraído, dato corregido y dato confirmado.
- No depender únicamente del color para comunicar errores o estados.

## 6. Estados y mensajes

La interfaz debe distinguir:
- Pendiente de completar.
- Procesando.
- Requiere revisión.
- Advertencia.
- Error bloqueante.
- Listo para generar.
- Generado.

Los mensajes deben indicar qué ocurre y cuál es la acción siguiente, sin alarmas innecesarias ni lenguaje técnico para usuarios finales.

## 7. Identidad y personalización

La dirección visual debe tener personalidad propia. Se definirán:
- Paleta de color y reglas de contraste.
- Tipografía y escala jerárquica.
- Espaciado y sistema de componentes.
- Iconografía.
- Estados interactivos y microinteracciones.
- Temas y opciones de personalización cuando no perjudiquen la consistencia.

No se fija todavía una paleta ni una marca definitiva.

## 8. Accesibilidad y responsive

- Navegación por teclado.
- Etiquetas y nombres accesibles.
- Contraste suficiente.
- Foco visible.
- Mensajes de error asociados a sus campos.
- Diseño adaptable sin eliminar funciones esenciales.
- Evitar que la interfaz dependa solo de arrastrar y soltar o de gestos.

## 9. Principio de calidad

Cada pantalla debe resolver una tarea concreta del flujo documental. Evitar paneles decorativos, métricas vacías y elementos que compitan con el documento. La calidad visual debe apoyar la productividad y la confianza en los datos.
