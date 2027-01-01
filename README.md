# DocuFlow

La página principal importa cualquier documento Word moderno (`.docx`) y lo muestra tal cual: páginas, estilos, tablas, imágenes, encabezados y pies.

El archivo se lee en el navegador. No hace falta cuenta, servidor ni base de datos para verlo.

## Cómo probarlo

```bash
cd frontend
npm install
npm run dev
```

Abre la dirección que indique Vite (normalmente http://127.0.0.1:5173), arrastra un `.docx` o pulsa **Importar Word**.

## Notas

- Se acepta el formato Office Open XML (`.docx`), incluidas plantillas con tablas, listas, imágenes y estilos propios.
- Los archivos binarios antiguos `.doc` no se pueden renderizar; ábrelos en Word y guárdalos como `.docx`.
- La fidelidad depende de lo que el visor pueda reconstruir a partir del XML de Word. Elementos muy específicos (algunos controles ActiveX, macros, objetos OLE) pueden no aparecer.
- El resto de módulos (clientes, expedientes, formularios) queda fuera de esta página por ahora. El código anterior del backend sigue en el repositorio, pero no forma parte del flujo principal.
