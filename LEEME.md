# ONYX — panel personal

## Abrirlo en la PC (local)

```powershell
node servidor.js
```

Luego entra a http://localhost:8765.

## Ponerlo en el celular y sincronizar

Usa siempre tus cuentas **personales** de GitHub y Google.

### A. Publicar el código (GitHub Pages, gratis)

El código queda público. No contiene tu nombre, rutina ni registros.

1. Entra a https://github.com con tu cuenta personal (o créala).
2. https://github.com/new → nombre `onyx` → **Public** → Create repository.
3. En el enlace "uploading an existing file", arrastra **el contenido** de la carpeta `onyx` → Commit changes. No subas `onyx-privado`.
4. Settings → Pages → Source "Deploy from a branch" → `main` / `(root)` → Save.
5. En un par de minutos estará en `https://TU-USUARIO.github.io/onyx/`.

### B. Permiso de Google Drive

1. https://console.cloud.google.com → crear proyecto `onyx`.
2. https://console.cloud.google.com/apis/library/drive.googleapis.com → **Habilitar**.
3. "Google Auth Platform" → Información de la marca: nombre ONYX y tu correo.
4. Público: **Externo**. En "Usuarios de prueba" agrega tu correo personal.
5. Acceso a los datos: agrega el permiso `https://www.googleapis.com/auth/drive.appdata`.
6. Clientes → Crear cliente → **Aplicación web**. En "Orígenes autorizados de JavaScript":
   - `https://TU-USUARIO.github.io` (sin `/onyx` ni barra final)
   - `http://localhost:8765`
7. Copia el **ID de cliente** (no necesitas el "secreto"; no lo pegues en ningún lado).
8. Pégalo en `config.js`, entre las comillas, y vuelve a subir ese archivo a GitHub.

### C. Primera sincronización

1. En la PC abre tu dirección `https://TU-USUARIO.github.io/onyx/`.
2. Ajustes → Respaldo → **Restaurar** → elige `onyx-privado\mi-perfil.json` (tu nombre, juegos y rutina).
   - Si ya habías registrado cosas en localhost: allí usa "Descargar respaldo" y restaura ese archivo aquí también.
3. Ajustes → Google Drive → **Conectar y sincronizar**.
4. En el Android abre la misma dirección en Chrome → Ajustes → **Conectar y sincronizar** → menú ⋮ → "Agregar a pantalla principal".

## Cómo funciona la sincronización

- La sesión de Google dura cerca de 1 hora. Mientras dura, los cambios se suben solos; después toca el indicador de arriba (○ o ●) para reconectar.
- Los cambios hechos en el otro dispositivo llegan al conectar o al hacer tú un cambio.
- Si dos dispositivos cambian el mismo registro, gana el más reciente.

## Dónde están los datos

- En el navegador de cada dispositivo, sin cifrar: quien use tu sesión o tu celular desbloqueado puede verlos.
- En la carpeta oculta de la app en tu Google Drive (`drive.appdata`). La app no puede ver tus otros archivos.
- Es un panel personal: no guardes aquí datos de tu empresa.
