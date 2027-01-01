# Motor de plantillas DOCX

**Estado:** primera implementación funcional limitada. El módulo permite seleccionar y reemplazar texto en párrafos del cuerpo y en celdas de tablas. La cobertura avanzada de Word sigue pendiente.

## 1. Objetivo

Permitir que una persona importe un archivo Word, seleccione un fragmento de texto, lo vincule con un campo de DocuFlow y genere después uno o varios DOCX con los datos del expediente.

El motor debe priorizar la conservación del documento original. No debe reconstruir páginas, tablas o estilos desde cero si puede modificar únicamente el contenido necesario.

## 2. Decisión propuesta

Adoptar una estrategia de **modificación quirúrgica del paquete DOCX (OOXML)**:

1. Conservar el archivo DOCX original como fuente inmutable de la plantilla.
2. Inspeccionar el documento y construir una representación de lectura para el editor.
3. Cuando el usuario seleccione texto, guardar una referencia estructural a la ubicación seleccionada, además de su texto y contexto.
4. Al generar, trabajar sobre una copia del paquete DOCX y sustituir únicamente los nodos de texto vinculados.
5. Mantener las partes no afectadas del paquete, sus relaciones y recursos.
6. Validar el resultado y devolver un DOCX descargable.

La modificación del XML se encapsulará en un módulo propio. Los demás módulos de DocuFlow no conocerán detalles de OOXML.

## 3. Bibliotecas evaluadas

### python-docx

Útil para abrir documentos, inspeccionar párrafos, tablas, estilos, secciones, encabezados y pies. Su modelo de texto distingue párrafos y fragmentos de formato (*runs*). Es una buena herramienta de apoyo, pero no resuelve por sí sola el caso completo de selección arbitraria ni garantiza compatibilidad con todas las características avanzadas de Word.

### docxtpl

Útil para plantillas creadas expresamente con etiquetas Jinja dentro del documento. No es el núcleo adecuado para DocuFlow: el usuario no debería tener que escribir etiquetas manualmente y una etiqueta común no puede atravesar libremente varios *runs*, párrafos o filas. Puede evaluarse más adelante para casos de plantillas avanzadas o repetición de bloques.

### OOXML y lxml

DOCX es un paquete basado en XML. Trabajar directamente sobre las partes XML permite conservar los recursos y componentes no afectados, y controlar exactamente qué texto se modifica. A cambio, exige implementar y probar cuidadosamente los casos de Word; no equivale a soportar automáticamente todas las funciones de Office.

**Elección aplicada:** python-docx para abrir, inspeccionar y guardar el paquete, con acceso controlado a los nodos OOXML de texto para mapear y sustituir rangos. No se usa un motor de plantillas que obligue al usuario a escribir etiquetas Jinja. La implementación actual está en `backend/modulos/plantillas/services.py`.

## 4. Cómo se representará una selección

No se debe guardar solamente el texto seleccionado: una misma frase puede aparecer varias veces.

Cada vinculación deberá identificar, como mínimo:

- La versión exacta del archivo fuente de la plantilla.
- La parte del paquete donde está el texto (por ejemplo, cuerpo, encabezado o pie).
- La ubicación estructural del párrafo o contenedor.
- El rango de caracteres dentro del texto lógico del párrafo.
- El texto seleccionado y un pequeño contexto anterior/posterior para detectar cambios.
- El identificador del campo de DocuFlow.

Los índices de párrafo y carácter sirven como localizador inicial, pero no son una identidad permanente. Si la plantilla cambia, DocuFlow debe comprobar que la selección sigue coincidiendo con el texto y contexto esperados. Si no puede resolverla de forma inequívoca, debe marcar la vinculación como pendiente de revisión; nunca reemplazar una coincidencia aproximada a ciegas.

Las vinculaciones pertenecen a una versión de plantilla. Una edición posterior del original crea una nueva versión y requiere validar o volver a asociar las vinculaciones.

## 5. Reemplazo y formato

Un párrafo Word puede repartir una frase entre varios *runs* porque parte del texto puede estar en negrita, cursiva, color u otro formato.

La capa de reemplazo debe:

1. Construir el texto lógico del párrafo a partir de sus nodos de texto compatibles.
2. Traducir el rango seleccionado a los nodos XML que contienen esos caracteres.
3. Conservar intacto el texto anterior y posterior a la selección.
4. Insertar el marcador interno en la posición seleccionada.
5. Eliminar únicamente los caracteres reemplazados de los nodos afectados.
6. Aplicar al valor generado el formato del primer carácter seleccionado, como regla inicial.

Cuando una selección atraviese varios estilos, el valor generado no puede conservar simultáneamente todos los estilos originales del texto sustituido. La regla inicial será heredar el estilo del inicio de la selección; el resto del párrafo y del documento debe permanecer intacto.

El marcador interno no tiene que mostrarse al usuario como sintaxis técnica. La interfaz puede mostrar una etiqueta visual de campo mientras la plantilla conserva una vinculación estructurada.

## 6. Alcance inicial implementado y prueba de concepto

La implementación actual ya cubre párrafos simples, selección que atraviesa varios runs y texto en celdas de tablas. La ampliación debe utilizar documentos creados en Word o LibreOffice y comprobar:

- Texto normal dentro de un párrafo.
- Selección que atraviesa varios *runs* con estilos distintos.
- Texto dentro de tablas y celdas.
- Encabezados y pies de página.
- Imágenes y texto cercano a imágenes.
- Saltos de página y saltos de sección.
- Campos repetidos que apuntan al mismo dato.
- Dos apariciones del mismo texto, para comprobar que se reemplaza solo la ubicación seleccionada.
- Plantilla sin modificaciones y plantilla editada después de crear una vinculación.
- Valores vacíos, caracteres acentuados, signos, saltos de línea y textos largos.

La prueba debe generar archivos de salida y abrirlos en Microsoft Word y LibreOffice. La comparación debe revisar estructura y apariencia, no solo que el archivo ZIP/XML sea válido.

## 7. Límites explícitos del primer alcance

No prometer soporte perfecto para todas las funciones de Word. Los siguientes casos requieren pruebas específicas y pueden quedar fuera de la primera versión del motor:

- Texto dentro de cuadros de texto y formas flotantes.
- Control de cambios y revisiones pendientes.
- Comentarios, notas al pie y notas al final.
- Controles de contenido y campos heredados de Word.
- Texto dentro de SmartArt, gráficos u objetos incrustados.
- Documentos protegidos o cifrados.
- Selecciones que atraviesen párrafos, celdas o partes diferentes.
- Estructuras complejas de listas y numeración cuando el reemplazo implique modificar bloques completos.

Si un documento contiene estructuras no soportadas, DocuFlow debe advertirlo antes de guardar la plantilla y conservar el original. No debe eliminar silenciosamente contenido desconocido.

## 8. Seguridad y operación

- Validar extensión, tipo real, tamaño y estructura del archivo.
- Tratar el DOCX como un paquete ZIP/XML no confiable; limitar tamaño descomprimido, cantidad de entradas y profundidad de procesamiento.
- No ejecutar macros ni contenido incrustado.
- Procesar sobre copias temporales aisladas.
- No aceptar rutas de archivos arbitrarias desde el cliente.
- Mantener el original y las versiones de plantilla según la política de retención.
- Registrar errores de procesamiento sin guardar contenido documental sensible en logs.

## 9. Criterios para aprobar el motor

La prueba se considera satisfactoria si:

1. El archivo generado abre sin reparación en Word y LibreOffice.
2. Las vinculaciones sustituyen únicamente el fragmento seleccionado.
3. Las apariciones no seleccionadas permanecen intactas.
4. Los estilos y elementos no afectados se conservan.
5. Tablas, encabezados, pies, imágenes y secciones de la muestra siguen presentes.
6. Los cambios en la plantilla se detectan y no provocan reemplazos incorrectos.
7. Los documentos con características no soportadas se rechazan o advierten de forma segura.
8. Se generan pruebas automatizadas para cada caso soportado.

El editor disponible es una vista de lectura de bloques, no un editor visual paginado que reproduzca fielmente Word. No se debe declarar compatibilidad con un componente avanzado hasta contar con pruebas específicas.

## 10. Referencias técnicas

- [Documentación oficial de python-docx: documentos](https://python-docx.readthedocs.io/en/latest/user/documents.html)
- [Documentación oficial de python-docx: texto, párrafos y runs](https://python-docx.readthedocs.io/en/stable/user/text.html)
- [Documentación oficial de python-docx: encabezados y pies](https://python-docx.readthedocs.io/en/latest/user/hdrftr.html)
- [Documentación de docxtpl](https://docxtpl.readthedocs.io/en/stable/)


## 11. Implementación actual

El flujo inicial está disponible desde la sección Plantillas del frontend y utiliza los endpoints definidos en `docs/IMPLEMENTACION_PLANTILLAS.md`. El backend verifica que el texto y rango guardados sigan coincidiendo con el DOCX original antes de generar. Las selecciones solapadas se rechazan. Cada documento generado se guarda como una copia independiente y se registra su envío.

La cobertura es intencionalmente limitada: no hay soporte general para selecciones que atraviesen párrafos, encabezados, pies, cuadros de texto o formas; tampoco para valores multilínea. Los documentos que incluyan estructuras no compatibles deben revisarse antes de usar el motor.
