# ClassPilot · clases interactivas

Una aplicación web para preparar clases, seguir un guion en privado, proyectar diapositivas y hacer encuestas desde teléfonos. Incluye una clase de 11 minutos sobre interpretación de gráficos. Podés cambiar el contenido desde el navegador.

**Tres ventanas de trabajo**

| Quién | Qué abre | Qué ve |
|---|---|---|
| Docente | Inicio, con clave | Editor, notas, tiempos, actividades, controles y resultados |
| Grupo en Zoom | La ventana de proyección que comparte el docente | Diapositiva, encuesta, resultados revelados o descanso |
| Participante | El QR o enlace de su sala | Encuesta activa y resultados cuando el docente los muestra |

## Empezar en Windows con PowerShell

Cloná el proyecto o descomprimí el ZIP, abrí la carpeta que contiene este README e instalá Python 3.12 si aún no lo tenés.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe server.py
```

En macOS o Linux usá los siguientes comandos.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python server.py
```

Abrí [localhost:8000](http://localhost:8000). La terminal muestra una clave temporal si no definiste ADMIN_PASSWORD. Se genera otra cuando volvés a iniciar el servidor. Cerrá con Ctrl+C. Para volver a usarlo alcanza con repetir el último comando. Este modo solo escucha en tu equipo.

## Primer ensayo con tres ventanas

1. Abrí **Cómo leer un gráfico → Dictar**. En el visor, hacé clic en **Abrir proyección**. En Zoom compartí solo esa ventana. Volvé al visor para manejar la clase.
2. Pulsá ↑ para cronometrar la portada. Al avanzar con Av Pág el reloj inicia automáticamente. Tocá cada paso de las notas para marcarlo.
3. En la segunda diapositiva, pulsá **Abrir votación**. Abrí **Copiar enlace de voto** en una ventana privada para probar como alumno. Para probar el circuito completo usá la clase de ejemplo en modo normal. El modo **Ensayar** mantiene un reloj aparte y evita cambiar la sala pública.
4. Votá, cerrá la encuesta y pulsá **Mostrar resultados**. En **Administrar encuestas** podés borrar los votos de prueba, exportar el CSV y descargar el QR. Cada sala conserva el mismo enlace para todas sus preguntas.
5. Abrí **Descanso** y elegí 5, 10 o 15 minutos o ingresá otra duración. Pulsá **Iniciar y proyectar**. El temporizador funciona independientemente de la encuesta. Pausá el reloj del docente si querés descontar la pausa. Usá **Volver a clase** para recuperar la diapositiva.
6. Exportá los tiempos desde el visor. Una nueva sesión con otro grupo puede partir de **Duplicar**, que crea otra sala sin votos.

**Atajos del visor** · Av Pág o → avanza, Re Pág o ← vuelve, ↑ inicia, ↓ reinicia con confirmación, Espacio pausa o continúa, F alterna pantalla completa. Los atajos actúan con el foco en el visor, fuera de campos de texto y selectores.

## Crear una clase propia

- **Nueva clase** abre el editor. Completá el título, los minutos, el contenido en pantalla y una línea por paso privado. Usá etiquetas como [DECÍ], [PREGUNTÁ], [ACCIÓN], [SI NADIE RESPONDE] y [TRANSICIÓN].
- Cada diapositiva admite texto o una imagen, una consigna copiable y sugerencias para cuando falte o sobre tiempo. El visor las muestra al acumular un minuto de diferencia respecto de lo planificado.
- Para incluir una votación, escribí la pregunta y entre dos y ocho opciones, una por línea. La explicación solo se muestra en el visor. Podés reabrir una encuesta conservando votos. Para una ronda nueva, reiniciá los resultados.
- **Guardar y abrir** guarda la clase completa, vuelve a la primera diapositiva y crea un registro de tiempos para esa versión. Cerrá las encuestas antes de editar. Si hay votos asociados a una pregunta, duplicá la clase para cambiarla sin perder resultados.
- **Exportar** descarga un JSON privado con contenido, notas, imágenes y respuestas. **Importar JSON** crea una sala independiente. Para generar el contenido con un asistente usá [el prompt reutilizable](docs/prompt.md) y [el ejemplo](examples/demo.json).

## Usar una presentación existente

Exportá la presentación desde PowerPoint o Google Slides a PDF sin notas. Para evitar datos sensibles revisá el PDF antes de convertirlo. Usá el conversor opcional con el mismo Python del entorno virtual.

```powershell
.\.venv\Scripts\python.exe -m pip install pymupdf
.\.venv\Scripts\python.exe tools/import_pdf.py "Mi clase.pdf" --title "Mi clase" --minutes 3
```

En macOS o Linux reemplazá el ejecutable por `.venv/bin/python`. Importá el archivo `clase-privada.json` en ClassPilot y completá notas y preguntas. Revisá los títulos automáticos. Las páginas se importan como imágenes, sin animaciones, enlaces activos ni notas del PowerPoint. Los QR impresos en ellas permanecen iguales. Para actualizar un QR reemplazá la imagen original. Máximo 300 diapositivas y 32 MiB por solicitud. Si hace falta, probá `--width 1050`. El conversor usa PyMuPDF por separado y de forma local.

## Clonar el repositorio

El código es público. Mantené las clases y los datos del servidor fuera de Git.

```bash
git clone https://github.com/lisandro101/ClassPilot.git
cd ClassPilot
```

El archivo .gitignore excluye datos locales, exportaciones de clase, credenciales y materiales. No agregues documentos privados a la carpeta web. En GitHub Actions se incluyen pruebas de API, navegador y construcción de Docker.

## Publicar para usarlo por Zoom

GitHub almacena el código. La votación compartida requiere un servidor con Python y un disco persistente. GitHub Pages por sí solo no ejecuta este backend. Consultá [despliegue y copias de seguridad](docs/hosting.md).

## Alcance y privacidad

Una instalación tiene una clave docente compartida. Cualquier persona con esa clave administra todas las clases. Para privacidad entre docentes usen instalaciones distintas. El QR habilita la votación sin registro. La aplicación identifica un navegador por cookie y admite un voto por pregunta y cookie. Al borrar las cookies o cambiar de dispositivo se puede votar otra vez. Usala para participación informal.

El progreso docente se guarda en el navegador por sala y versión. No sincroniza tiempos entre equipos. Cerrá o pausá el reloj antes de abandonar una clase para evitar que siga contando. El QR y la proyección son enlaces de acceso por posesión. La aplicación no pide nombres ni correos. Los registros del servidor o de un proxy pueden incluir direcciones IP y rutas. Compartí únicamente las URL que correspondan y protegé tus copias.

## Pruebas

```bash
python -m unittest discover -s tests -v
node --check web/app.js
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

Node solo se usa para verificar la sintaxis. El servidor utiliza Python, SQLite y ReportLab para generar los QR. La interfaz usa HTML, CSS y JavaScript sin compilación.
