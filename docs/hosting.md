# Servidor para una clase remota

## Docker Compose en un servidor propio

1. Usá un servidor con Docker Compose y una dirección estable. Cloná el repositorio.
2. Copiá .env.example a .env. Definí ADMIN_PASSWORD con una clave aleatoria privada de al menos 16 caracteres y PUBLIC_URL con el origen HTTPS completo, sin ruta ni barra final. Podés generar una clave con `python -c "import secrets; print(secrets.token_urlsafe(32))"`.
3. Ejecutá `docker compose up -d --build`. El contenedor escucha en 8000, expuesto únicamente en la interfaz local del servidor. Los datos se escriben en el volumen aulas. No uses `down -v` si querés conservarlos.
4. Configurá un proxy HTTPS en el host que conserve el encabezado Host. Un ejemplo de Caddyfile para un dominio propio es el siguiente. Reemplazá el dominio por el de tu servidor y configurá el DNS.

```text
classpilot.example.org {
    reverse_proxy 127.0.0.1:8000
}
```

5. Entrá por el dominio, importá tu clase y verificá el QR desde un teléfono con datos móviles. Confirmá que se pueda votar y que solo se vean los resultados después de revelarlos. Borrá los votos de prueba antes del encuentro.

En un servicio de contenedores, usá el Dockerfile incluido, puerto interno 8000 y un volumen persistente en /data con escritura para el usuario 10001. Configurá PUBLIC_URL y ADMIN_PASSWORD como variables del servicio. Usá una sola instancia. La base se inicializa en el primer arranque. Evitá el escalado a cero durante la clase. El servidor de desarrollo de server.py está pensado para pruebas locales. El archivo .env lo lee Compose.

## Operación

La sala se actualiza mediante consultas HTTP aproximadamente cada dos segundos. Hacé una prueba de carga antes de usarla con un grupo grande. Configurá límites de solicitudes en el proxy, particularmente para /api/login. El proxy puede agrupar varios usuarios bajo la misma IP. No habilites registros de cuerpos de solicitudes. Si el alojamiento limita los archivos subidos, revisá su límite además del de ClassPilot.

Para una copia consistente mientras el servicio está activo, ejecutá desde el host:

```bash
docker compose exec -T aula python -c "import sqlite3; sqlite3.connect('/data/aula.db').backup(sqlite3.connect('/tmp/copia.db'))"
docker compose cp aula:/tmp/copia.db ./copia.db
```

Guardá la copia cifrada fuera del repositorio. Incluye las sesiones. Para invalidar sesiones, por ejemplo al rotar la clave, ejecutá:

```bash
docker compose exec -T aula python -c "import sqlite3; db=sqlite3.connect('/data/aula.db'); db.execute('DELETE FROM sessions'); db.commit()"
```

Para migrar solamente clases usá la exportación JSON privada. Al importarlas en otra instalación cambian las URL y los QR. Para conservar los identificadores de sala y los resultados necesitás conservar la base, y para conservar los QR también el dominio.
