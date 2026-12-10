# Plan de la app Android (Capacitor + AdMob)

**Estado (2026-12-08):** rama `app`. Hecha la fase 0 y parte de la 1 (Worker publicado en la app, `initializeAuth`, botón atrás, audio en segundo plano, pantalla completa y horizontal); APK de depuración probado en un Android 14 (combate a unos 61 fps, botón atrás, cuenta anónima y sala online contra la web); sin comprobar el audio en segundo plano ni el modo avión. Falta de la fase 1: Firebase y tipografías dentro de la app y revisar bordes seguros. Fase 2 programada e instalada, **sin probar el acceso con Google en el móvil**: app Android en Firebase (`1:349874552115:android:fbede651dad7f6a6255246`) con los SHA-1 y SHA-256 de depuración, `android/app/google-services.json` y `tokenGoogle` en `src/app.js`. Faltan en Firebase los SHA de la clave de subida y de la firma de Play. Apple sigue oculto en la app. Fase 3 programada y compilada (2026-12-10), **sin probar en un móvil**: ver «AdMob».

Compilar: `npm run sync` y, en `android/`, `.\gradlew.bat assembleDebug` con `JAVA_HOME` en un JDK 21 y `ANDROID_HOME` en `%LOCALAPPDATA%\Android\Sdk`.

Decidido: la web es temporal y desaparecerá (no diseñar nada para ella); Android primero e iPhone después con la misma base (Codemagic); anuncios solo con recompensa.

## Requisitos y versiones (npm, 2026-12-07)

- Capacitor 9.1.1 exige **Node 24** o superior (el PC tiene 22).
- `@capacitor/{app,share,browser,splash-screen,status-bar,screen-orientation}` 9.0.x, `@capacitor-community/admob` 9.0.0, `@capacitor-firebase/{authentication,analytics}` 8.7.0, `@capacitor/assets` 4.0.0.
- Sin verificar: API `SystemBars`, targetSdk de Capacitor 9, `mailto:` en el WebView y nombres de los métodos de consentimiento de AdMob 9.

## Fases

| Fase | Contenido | Se comprueba |
|---|---|---|
| 0. Esqueleto | `package.json` sin `"type":"module"` (`server.js` es CommonJS); `capacitor.config.json` con `appId` `com.aevloop.headfighter` (inmutable tras publicar) y `webDir` `www`; `tools/copiar-web.mjs` copia solo `index.html`, `css/`, `src/`, `assets/` y escribe `src/build.js` (`PRUEBA`); orientación `sensorLandscape` | El juego abre en un móvil por USB |
| 1. WebView | Ver «Lo que se rompe» | Online contra el Worker, cuenta anónima, atrás, segundo plano y modo avión |
| 2. Google nativo | `@capacitor-firebase/authentication` con `skipNativeAuth: true`; en `cuenta.js`, credencial nativa en lugar de ventanas; app Android en Firebase con SHA-1 de depuración, subida y firma de Play | Anónimo → Google conserva datos; también en la versión descargada de Play |
| 3. AdMob | Proveedor `src/anunciosAdmob.js` para `ads.js`; consentimiento UMP; fila de opciones de privacidad en Ajustes; ids de prueba mientras `PRUEBA`; contenido máximo `T` | Premio una sola vez; sin anuncio cargado no sale el botón |
| 4. Analítica | `@capacitor-firebase/analytics`, apagada en el manifiesto hasta que se acepte | DebugView |
| 5. Publicación interna | Icono (hecho) y splash; `android/keystore.properties` ignorado por git; AAB a prueba interna | Instalación desde Play |
| 6. Ficha | Seguridad de datos, anuncios, ID de publicidad, público 14+, cuestionario de clasificación | — |

## AdMob (fase 3)

- Apps «Head Fighter» en AdMob, sin tienda vinculada (hasta añadir Play / App Store en AdMob, el servicio de anuncios va limitado):
  - Android: app `ca-app-pub-7102180082835106~4481468071` (en `AndroidManifest.xml`), bloque `ca-app-pub-7102180082835106/1256538939`.
  - iOS: app `ca-app-pub-7102180082835106~2290419001` (en `Info.plist`, `GADApplicationIdentifier`), bloque `ca-app-pub-7102180082835106/8967507999`.
- Un solo bloque bonificado «Recompensa» por plataforma para todos los puntos; `BLOQUES` en `anunciosAdmob.js` elige por `Capacitor.getPlatform()`. El premio lo decide el juego (`AD_POINTS`), no AdMob.
- Mensajes de consentimiento publicados en «Privacidad y mensajes» (2026-12-10): reglamentos europeos (uno por app, creados solos por AdMob, 32 idiomas con español, botón «No consentir» en todos los países, política `https://aevloop.com/privacy/head-fighter/`); estados de EE. UU. (las dos apps, inglés y español); explicativo del IDFA (solo iOS, inglés y español). Los muestra el SDK UMP; no hay código propio.
- `src/anunciosAdmob.js`: consentimiento UMP → `initialize` (contenido máximo Teen) → carga un anuncio y precarga el siguiente tras cada uno; si falla, reintenta al minuto. `showRewardVideoAd` solo responde si se gana el premio, así que se espera a `Dismissed` y se mira si llegó `Reward`.
- `ads.js` solo usa el proveedor simulado en el navegador; en la app no hay botones de anuncio hasta que AdMob tiene uno cargado (o nunca, sin consentimiento).
- Botón ANUNCIOS de Ajustes (`btn-ads`): solo en la app y si Google pide ofrecer cambiar el consentimiento; abre su formulario.
- `src/build.js` → `PRUEBA`. `tools/copiar-web.mjs` lo reescribe en `www/`: `PRUEBA = true` (bloque de prueba de Google) salvo con `PUBLICAR=1` (`$env:PUBLICAR='1'; npm run sync`), solo para la versión de Play. Con `PRUEBA = false` el aviso de privacidad cambia el texto de «anuncios de prueba» por el de AdMob.
- Falta en AdMob: categorías bloqueadas, vincular las tiendas al publicar y `app-ads.txt` en aevloop.com.

## Fase 7. iPhone (después de Android)

Reutiliza las fases 0 a 4. Se compila en Codemagic con Node 24 (el usuario está en Windows) y se prueba por TestFlight en un iPhone.

**Estado (2026-12-10):** generado `ios/` (`@capacitor/ios` 9, dependencias por Swift Package Manager, sin CocoaPods); `npm run sync` sincroniza Android e iOS. `Info.plist`: solo horizontal (también iPad, con `UIRequiresFullScreen`), región `es`, `GADApplicationIdentifier`, `NSUserTrackingUsageDescription` y los 50 `SKAdNetworkItems` de Google (lista del 30-01-2026; revisarla al publicar). Sin compilar nunca. **Bloqueante:** `@capacitor-firebase/authentication` llama a `FirebaseApp.configure()` al cargar, así que la app se cierra al abrir hasta que exista `ios/App/App/GoogleService-Info.plist` (app iOS en Firebase con el bundle `com.aevloop.headfighter`).

- `codemagic.yaml` (hecho: `npx cap add ios` y orientación horizontal).
- App iOS en Firebase (`GoogleService-Info.plist`). AdMob ya tiene app, bloque y mensaje del IDFA (ver «AdMob»); `Info.plist` ya configurado para AdMob.
- **Acceso con Apple obligatorio** al ofrecer Google (norma 4.8): activar el proveedor en Firebase, la capacidad en el identificador de la app y `apple: true`; la clave la pone el usuario. Probar que borrar la cuenta revoca el permiso.
- Ficha de App Store: privacidad de la app y clasificación por edad. Riesgo de rechazo por los remates con drogas y alcohol (1.4.3).

## Lo que se rompe dentro del WebView (fase 1)

- `src/net/config.js`: el origen de la app es `localhost` y apuntaría al Worker local. **Crítico.**
- `worker/wrangler.toml`: añadir `https://localhost` y `capacitor://localhost` a los orígenes y publicar.
- Firebase desde la CDN: copiarlo a `src/vendor/firebase/` y usar `initializeAuth` con `indexedDBLocalPersistence`.
- Tipografías de Google Fonts: copiarlas a `assets/fonts/`.
- Enlaces externos con `@capacitor/browser`; botón atrás con `@capacitor/app`; suspender el audio en segundo plano; ocultar la pantalla completa; revisar los bordes seguros.

## Lo que hace el usuario

Instalar Node 24; conectar un móvil; en Firebase, la app Android y los SHA; en AdMob, la app, la unidad con recompensa, el mensaje RGPD y las categorías bloqueadas; la clave de firma y sus contraseñas; en Play Console, crear la app y subir.

## Riesgos

- La clasificación puede salir PEGI 16 (drogas y alcohol), por encima de los 14 declarados.
- Sin el SHA-1 de Play en Firebase, Google falla solo en la versión de Play.
- Cuenta personal de Play creada después del 13-11-2023: prueba cerrada de 12 personas durante 14 días antes de producción.
- Los premios por anuncio se dan en el móvil, sin verificación en el servidor (aceptado: el progreso es local).

## Icono

El logo es `assets/logo/icono.svg` (vista previa en `tools/logo.html`). Los iconos de Android y el logo del arranque (`drawable-nodpi/splash_logo.png`, sobre `#160a35`) se regeneran con `node tools/iconos-android.mjs` abriendo http://localhost:8799.
