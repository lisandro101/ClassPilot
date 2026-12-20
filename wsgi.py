import server

if len(server.PASSWORD)<16:
    raise RuntimeError('Configurá ADMIN_PASSWORD con al menos 16 caracteres')
if not server.URL.startswith(('https://','http://')):
    raise RuntimeError('Configurá PUBLIC_URL con la URL de la aplicación')
server.init()
application=server.application
