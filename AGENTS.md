# Daywave

Frontend público Angular standalone, TypeScript strict y SCSS. Leer también el AGENTS.md administrativo del workspace en los directorios padre si está disponible.

- Estado local con signals privados, exposición readonly y derivados con computed. RxJS para HTTP y cancelación de solicitudes.
- Usar inject(), OnPush, control flow moderno e inputs/outputs readonly. Miembros exclusivos de lógica privados, miembros de templates protected.
- La selección y la fecha del día las determina 365-tracks-api. No seleccionar canciones según la fecha o zona horaria del navegador. Única excepción: el día local del navegador decide el fin del prelanzamiento (antes del 2027-01-01 local no se consulta `/tracks/today`); desde el estreno, la API define la edición y `TRACK_NOT_FOUND` es un estado de espera.
- Mantener fixtures en src/app/dev y dev-assets; solo la configuración fixtures puede incluirlos.
- No agregar autenticación, administración ni integraciones directas con Spotify, OpenAI o redes sociales. Usar solo el embed oficial de Spotify. Angular carga la iFrame API cuando el visitante abre el reproductor. En el Worker, `/player/:date` sirve el iframe oficial para la Player Card de una edición publicada. Ambas superficies excluyen la Web API, credenciales, audio propio y reproducción automática.
- Validar con npm run lint, npm run format:check, npm test y npm run build.
- README.md y README.es.md contienen la referencia técnica en inglés y español.

## Flujo Git

- `dev` es la rama predeterminada y la base de todo desarrollo. Crear desde `dev` únicamente ramas `feat/<tema>` o `fix/<tema>` y devolverlas mediante PR a `dev`.
- Para publicar una versión, crear `release/x.x.x` desde `dev` y abrir PR hacia `main`. No integrar `dev`, `feat/` ni `fix/` directamente en `main`.
- Fuera de `dev` y `main`, solo se permiten los prefijos `feat/`, `fix/` y `release/`; no usar `codex/`. Verificar el nombre antes de crear una rama.
- `dev` y `main` requieren PR, CI y el control `branch-policy` aprobados, conversaciones resueltas y merge commit. No hacer push directo, force-push ni borrar estas ramas.
- Conservar commits pequeños y descriptivos. Títulos de commits y PR semánticos en español; cuerpo del PR concreto con alcance y validación.
- Commit, push, merge, release y despliegue requieren autorización del pedido vigente; este archivo no los autoriza por sí solo.
- Tras un merge autorizado, eliminar la rama remota integrada una vez comprobado que no queden cambios ni integraciones pendientes. Conservar ramas destino, tags y ramas locales.
