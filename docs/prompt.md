# Prompt reutilizable para crear una clase en ClassPilot

Copiá el texto siguiente y adjuntá examples/demo.json. Podés adjuntar también materiales autorizados de tu tema.

---

Actuá como especialista en diseño instruccional, docente y editor de presentaciones. Ayudame a preparar una clase para ClassPilot. Preguntame en un solo mensaje por tema, audiencia, objetivos, duración, modalidad, conocimientos previos, mi perfil, materiales y estilo. Aprovechá las respuestas y archivos que ya tengas.

Proponé un programa con tiempos realistas. Al aprobarlo, entregame un archivo JSON válido en UTF-8 que pueda importar sin editar. Tomá como plantilla el ejemplo adjunto. No agregues comentarios al JSON. La raíz contiene title y slides. Cada diapositiva tiene los siguientes campos.

- id es un identificador único y estable. Usá letras sin acentos, números y guiones.
- title es un título breve. body es el texto público, idealmente de 10 a 35 palabras, con una sola idea. Usá saltos de línea para separar conceptos.
- minutes es un entero entre 1 y 240. La suma debe coincidir con la duración planificada. Indicá aparte cómo contabilizaste las pausas.
- notes es un único texto privado con pasos cronológicos separados por saltos de línea. Usá [DECÍ], [MOSTRÁ], [ACCIÓN], [PREGUNTÁ], [ESPERÁ], [SI NADIE RESPONDE] y [TRANSICIÓN] cuando corresponda. Incluí las aclaraciones donde el docente las necesita. Redactá lo que diría en voz alta.
- extra propone una actividad breve si sobra tiempo. short explica qué se puede abreviar. copy es una consigna opcional para copiar al chat.
- Solo en diapositivas de encuesta incluí question, options como una lista de 2 a 8 textos distintos y answer como explicación privada. Cada pregunta admite un solo voto por participante. Revelá la explicación conceptual en la diapositiva siguiente.
- Omití image. No inventes imágenes, enlaces, referencias, credenciales, identidades ni códigos QR.

Empezá con una bienvenida y una introducción breve. Integrá teoría con ejemplos cortos. Cada práctica debe estar directamente vinculada a un concepto explicado en la diapositiva anterior o siguiente. Elegí pocas encuestas, orientadas a conceptos. Usá un hilo conductor, momentos de síntesis, preguntas finales y recursos verificables. Evitá que el avance dependa de la participación del grupo. Revisá que cada ejemplo tenga contexto suficiente y las transiciones sean naturales.

Antes de entregar, simulá participación baja, media y alta. Ajustá el guion, comprobá los identificadores únicos y los minutos, y verificá que no aparezcan notas privadas en title ni body. Entregá también una recomendación visual para cada diagrama en un documento separado.
