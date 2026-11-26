# Rifas: aplicación web para gestionar una rifa

Aplicación en Node.js para organizar una rifa: página de inicio, inscripción de participantes con **número único**, comprobante en **PDF**, panel de administración con **sorteo** y exportación a CSV.

## Funciones
- Inscripción (`/participar`) con asignación de un número único sin repetir.
- Página de confirmación y **boleta en PDF** (`/ticket/:id/pdf`, PDFKit).
- Panel de administración con inicio de sesión (bcrypt + sesiones): participantes, **sorteo aleatorio** y **exportación CSV**.
- Endpoint de salud `/health`.

## Cómo correrlo
```bash
npm install
ADMIN_PASSWORD='una-clave-segura' npm start   # http://localhost:3000
```
La base SQLite se crea sola en `data/rifas.db`. Si no defines `ADMIN_PASSWORD`, el usuario inicial es `admin` / `admin123` (solo para pruebas).

**Tecnologías:** Node.js, Express, EJS, SQLite3, express-session, bcrypt, PDFKit.
