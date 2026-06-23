# Software Alabanza Norte

Aplicacion React + Vite para gestionar programaciones de alabanza, asistencia, devocionales y generaciones.

## Variables de entorno

Configura estas variables en Vercel para produccion.

### Firebase

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

### Cloudinary

Estas variables solo las usa la funcion serverless `/api/cloudinary-signature`.

```env
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
FIREBASE_WEB_API_KEY=
```

`FIREBASE_WEB_API_KEY` puede tener el mismo valor que `VITE_FIREBASE_API_KEY`. Se usa para validar el token de Firebase antes de firmar una subida a Cloudinary.
