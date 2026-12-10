// Configuración pública de Firebase. Con `null` no se carga nada de Firebase, no se pide
// consentimiento y no se envía ningún dato.
//
// Al crear el proyecto, copiar de «Configuración del proyecto → Tus apps → SDK (CDN)»:
//   export const FIREBASE = {
//     sdk: 'X.Y.Z', // versión que aparece en las URL de gstatic
//     options: { apiKey, authDomain, projectId, appId, measurementId },
//   };
// Estos valores no son secretos: viajan en la web.
export const FIREBASE = {
  sdk: '13.4.0',
  google: true, // cada acceso, true solo si su proveedor está activado en Authentication
  apple: false,
  correo: true, // «Correo electrónico/contraseña» en Authentication → Método de acceso
  options: {
    apiKey: 'AIzaSyBo6RVb2Tt8rRxH_U8oo79JfQlVO69fApE',
    authDomain: 'head-fighter.firebaseapp.com',
    projectId: 'head-fighter',
    appId: '1:349874552115:web:ca219167a41631ca255246',
    measurementId: 'G-G978FX9RH4',
  },
};
