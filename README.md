# MacroLog

Aplicación móvil de nutrición y progreso para Android e iOS. La versión 1.3.0 incluye diario sin conexión, recordatorios locales, herramientas de captura y sincronización con Firebase Authentication y Cloud Firestore. Usa React Native, Expo SDK 57, Expo Router, TypeScript estricto, NativeWind, Zustand y Expo SQLite. Los formularios usan React Hook Form y Zod.

## Instalación y ejecución

Requiere Node.js 22.13+ (LTS) o 24.3+ y npm. Para compilar Android en el equipo, instala Android Studio y configura el SDK de Android, la plataforma 36 y un JDK compatible con el Gradle de Expo. Para ejecutar iOS en un simulador o dispositivo local, usa macOS con Xcode.

```sh
npm ci
npm run android
# En macOS con Xcode:
npm run ios
```

Los comandos generan el proyecto nativo y arrancan Metro para el desarrollo. Con una compilación de desarrollo ya instalada, inicia Metro con `npm start`. En Windows, usa una ruta de trabajo corta, por ejemplo `C:\macrolog`, si Ninja informa de rutas de más de 260 caracteres.

## Conectar Firebase

El proyecto activo en `.firebaserc` es [MacroLog](https://console.firebase.google.com/project/macrolog-pa-a34c0oe/overview). Usa la base predeterminada de Firestore Standard en `us-east1` (Carolina del Sur) y acceso por correo y contraseña. La instalación local toma la configuración pública de `.env.local`, excluida de Git. El registro «MacroLog Expo» corresponde al SDK JavaScript que ejecuta la app nativa de Android e iOS.

### Configurar otra instalación

La app arranca en modo local si falta alguno de los tres valores públicos. Las funciones de cuenta aparecen al configurar Firebase. Usa un proyecto dedicado para que las reglas de MacroLog se apliquen únicamente a los datos de esta app.

1. En la [consola de Firebase](https://console.firebase.google.com/), crea un proyecto dedicado y una base de Cloud Firestore en modo nativo. Selecciona la región.
2. Registra una aplicación de tipo Web para obtener la configuración del SDK JavaScript que usa React Native. Copia `.env.example` a `.env.local` y asigna `apiKey`, `projectId` y `appId` a sus variables respectivas. Usa la misma configuración pública en el entorno de compilación de EAS. Mantén las credenciales de administración fuera del cliente.
3. Ejecuta `npx -y firebase-tools@latest login` y `npx -y firebase-tools@latest deploy --only "auth,firestore:rules" --project ID_DEL_PROYECTO`. El despliegue habilita el acceso por correo y contraseña, publica `firestore.rules` y sustituye las reglas actuales de esa base.
4. Reinicia Metro con `npx expo start --clear` o genera un nuevo APK. Entra en **Perfil → Cuenta y sincronización** o usa el acceso de la pantalla inicial. Puedes crear una cuenta, recuperar la contraseña por correo o iniciar sesión para descargar tu diario.

### Datos y recuperación

Cada cuenta usa una base SQLite propia y el diario de invitado conserva el archivo de la versión 1.0. Si la cuenta está vacía, puedes copiar el diario de invitado después de la primera sincronización. La copia requiere confirmación. El original sigue disponible al cerrar sesión. Las sesiones se guardan en SecureStore. El cierre de sesión conserva la base privada de la cuenta en el almacenamiento de la app para reanudar cambios pendientes al volver a entrar.

Cada edición genera una entrada de cola en la misma transacción SQLite. El cliente consulta cambios por revisión y guarda lotes de hasta 100 registros en transacciones de Firestore. Las rutas son `journals/{uid}` y `journals/{uid}/records/{clave}`. Los datos de recetas y sus ingredientes se sincronizan juntos. Una eliminación conserva un marcador sin contenido nutricional. La sincronización se ejecuta después de editar, al recuperar conexión, al volver a la app y cada dos minutos en primer plano. También puedes iniciarla desde la pantalla de cuenta.

Si dos dispositivos cambian un mismo registro, la pantalla de cuenta permite elegir qué versión conservar para los conflictos pendientes. El borrado completo del diario prevalece sobre cambios anteriores sin sincronizar. El borrado se propaga al reconectar y mantiene la cuenta de acceso. La exportación JSON se realiza desde **Perfil → Mis datos**.

### Firebase local

Instala Java 25 o posterior y usa Node 24. Ejecuta `npm run firebase:emulators` y en otra terminal `npm run test:firebase`. La suite utiliza el proyecto aislado `demo-macrolog`, con Auth en el puerto 9099 y Firestore en 8085. Comprueba el aislamiento de cuentas, la recuperación en una segunda base, los reintentos, los conflictos y los borrados. Los rechazos de permisos provocados por estas pruebas son intencionales.

Para probar en desarrollo, establece `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=10.0.2.2` en Android Emulator o `127.0.0.1` en el simulador iOS. Elimina esa variable para usar el proyecto real. El cliente de producción ignora el host local.

## APK de prueba

Si ya tienes el APK, ábrelo en el teléfono o instálalo con `adb install -r artifacts/MacroLog-1.3.0.apk` desde una copia que incluya el archivo de prueba.

### Con EAS Build

```sh
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build --platform android --profile preview
```

Vincula el proyecto al espacio de Expo que deba ser propietario. El perfil `preview` genera un APK instalable desde la página de la compilación. El perfil `production` genera un AAB para Google Play cuando el proyecto y las credenciales de firma estén configurados. [Guía de APK de Expo](https://docs.expo.dev/build-reference/apk/)

### En Windows con Android Studio

```powershell
npx expo prebuild --platform android
Set-Location android
.\gradlew.bat :app:assembleRelease
```

El APK queda en `android/app/build/outputs/apk/release/app-release.apk`. La configuración que genera Expo firma esta compilación local con la clave de depuración. Úsala para probar en un dispositivo sin Metro. Para la distribución pública, usa la firma de producción.

Si Gradle agota el espacio de clases de la JVM en Windows y el equipo tiene memoria suficiente, puedes repetir el comando con `"-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1536m" --max-workers=4`.

## Uso del diario

- Completa el perfil y revisa las metas diarias. La opción «Prefiero omitirlo» permite fijarlas manualmente. La estimación para adultos usa Mifflin–St Jeor, un multiplicador de actividad y un ajuste por objetivo. La frecuencia de entrenamiento se registra en el perfil. [Ecuación original de Mifflin y colaboradores](https://pubmed.ncbi.nlm.nih.gov/2305711/)
- Registra un alimento por 100 g, unidad o porción. Indica su fuente y el estado en el que se midió. Los valores para crudo, congelado y cocido se introducen según la referencia disponible. Edita un registro para corregir la cantidad, la fecha nutricional o el grupo de comida.
- Guarda alimentos en el catálogo. Los favoritos, recientes, recetas y combinaciones pueden reutilizarse en el diario. Cada registro guarda su propia copia de los valores nutricionales.
- Consulta el historial por semana o mes. Los promedios usan días con alimentos registrados. El conteo de días dentro de la meta compara cada total con el objetivo aplicable a la fecha, con tolerancia de ±5 %.
- En Progreso puedes registrar varias mediciones en un día, con hora, momento, cintura y grasa corporal opcionales. La tendencia de siete días promedia primero las mediciones de cada fecha.
- Configura el cierre del día en **Perfil → Preferencias**. El cierre personalizado usa la hora local. El modo manual mantiene el día abierto hasta seleccionar **Finalizar día**, y permite revisar registros de fechas anteriores.
- En **Perfil → Mis datos**, puedes compartir un archivo JSON o borrar el diario del dispositivo. Cualquier copia que compartas se administra desde su destino.

El catálogo empieza vacío. Los alimentos ficticios se guardan solo en `tests/fixtures.ts` para ejecutar las pruebas.

## Arquitectura

- `app/` contiene las rutas de onboarding, pestañas, edición y configuración.
- `src/features/` contiene las pantallas por módulo. `src/components/` contiene los controles, calendario y gráficas compartidos.
- `src/domain/` implementa cálculos de nutrientes, porciones, fechas y progreso sin dependencias de interfaz.
- `src/database/` contiene migraciones de SQLite y consultas parametrizadas. La base usa UUID, claves foráneas, índices y transacciones. Los totales se calculan a partir del diario.
- `src/stores/` conecta el repositorio con el estado reactivo. `src/i18n/` centraliza la configuración `es-PA`, formatos y etiquetas del dominio.

La versión de Expo está fijada a la rama compatible con NativeWind 4. El árbol de npm aplica dos overrides de seguridad. El parche de `query-string` adapta la importación al decodificador actualizado. `npm ci` lo aplica automáticamente.

## Verificación

```sh
npm test
npm run typecheck
npm run bundle
npx expo install --check
npm audit
```

Las pruebas de persistencia ejecutan el repositorio y las migraciones reales sobre SQLite mediante `node:sqlite`. El comando `bundle` genera los bundles JavaScript de Android e iOS. En una instalación conectada, ejecuta `node --env-file=.env.local scripts/check-firebase-bundle.mjs` después de `npm run bundle` para comprobar que ambos paquetes contienen la configuración correcta sin mostrar sus valores. Si cambia la configuración, vuelve a generar también el APK.

## Registro y asistente de la fase 3

- Para registrar un alimento indica el nombre, la cantidad, las calorías y la proteína. Puedes desplegar los campos opcionales de carbohidratos, grasas, azúcares, fibra y sodio. Un cero es un valor conocido. Un campo vacío queda como `null`. Un día o una receta con datos incompletos no muestra esos totales como exactos. Cada promedio excluye los días con datos incompletos para ese nutriente. Actualiza todos los dispositivos a 1.2.1 antes de sincronizar los campos opcionales.
- **Registrar → Código de barras** admite cámara o números del envase. Busca primero en el catálogo y luego consulta [Open Food Facts](https://world.openfoodfacts.org/data) (ODbL). Revisa la etiqueta y las unidades. Cuando la cantidad del envase indica volumen, la referencia es una porción de 100 ml. Puedes guardar un producto desconocido con su código.
- **Describir comida** busca coincidencias exactas en el catálogo sin conexión. Por ejemplo, «Desayuné cuatro huevos y 98 g de pan» requiere un huevo por unidad y pan por gramos. Si hay varias coincidencias, elige el alimento manualmente.
- **Foto de la comida** permite tomar una foto o elegir una imagen, introducir el peso y completar el registro sin enviarla. Si activas «Conservar foto», la copia JPEG permanece en la base SQLite de la cuenta del dispositivo. Se incluye en la exportación JSON. No se copia con el diario de invitado ni se sincroniza con otros dispositivos. Eliminar el registro elimina su copia, sin afectar a la galería.
- **Mi asistente** utiliza el día seleccionado y la semana de lunes a domingo. Las respuestas se calculan en el teléfono para las consultas de nutrientes, metas, agua, promedios y opciones de proteína según el catálogo. Son orientativas.

### Activar estimaciones de OpenAI

El APK verifica si la función está disponible al abrir la pantalla de captura con una sesión iniciada. El registro manual, la búsqueda en el catálogo y el asistente local funcionan mientras el servicio está inactivo. La cuenta de Firebase y la API de OpenAI tienen facturación independiente. La función requiere [Blaze para desplegar en Firebase](https://firebase.google.com/docs/functions/get-started). Decide el presupuesto antes de activarla.

La función `estimateMeal` utiliza [Responses API](https://developers.openai.com/api/docs/quickstart), [imágenes](https://developers.openai.com/api/docs/guides/images-vision) y [salidas estructuradas](https://developers.openai.com/api/docs/guides/structured-outputs) con `gpt-5.4-mini`. Solo envía el texto, el peso y la imagen elegidos al solicitar una estimación. Usa `store: false`. El cliente y el servidor validan los resultados. La función exige una cuenta y limita los intentos a 20 por usuario y 200 globales al día UTC. La colección privada `estimate_limits` admite configurar una política TTL sobre `expires` si se desea retirar los contadores antiguos. Estas cuotas no equivalen a un límite monetario.

Con Node 22 para Functions, desde la raíz del proyecto ejecuta los dos primeros comandos para probar el servidor. Los dos últimos requieren la decisión de activar el servicio. Introduce la clave directamente en el indicador seguro de la CLI. Nunca la escribas en la app ni en variables EXPO_PUBLIC.

```sh
npm --prefix functions ci
npm --prefix functions test
npx -y firebase-tools@latest functions:secrets:set OPENAI_API_KEY --project macrolog-pa-a34c0oe
npx -y firebase-tools@latest deploy --only functions:estimateMeal --project macrolog-pa-a34c0oe
```

Para desarrollo, copia `functions/.secret.local.example` a `functions/.secret.local` y configura una clave de prueba solo allí. Ejecuta `npm --prefix functions run build` y `npx -y firebase-tools@latest emulators:start --only "auth,firestore,functions" --project demo-macrolog`. Los emuladores de Firebase no emulan OpenAI. Una estimación con clave válida realiza una llamada real y puede generar cargos.

## Recordatorios y rendimiento de la fase 4

Abre **Perfil → Recordatorios**. Los siete avisos empiezan desactivados. Activa los que necesites, escribe cuatro dígitos en formato de 24 horas y pulsa **Guardar recordatorios**. Para el resumen semanal puedes elegir también el día. La primera vez que actives un aviso o solicites una prueba, concede el permiso del sistema. Si lo bloqueaste, entra en los ajustes del dispositivo desde la misma pantalla.

Cada perfil guarda sus horarios en SQLite en ese dispositivo. Los avisos funcionan sin internet, usan la hora local y pueden retrasarse por las políticas de batería del sistema. Al pulsar un aviso se abre el registro de la comida correspondiente, el diario, el peso o el historial semanal. El recordatorio de cierre no finaliza el día por sí solo. Para cancelar avisos, apaga sus interruptores y guarda. **Enviar aviso de prueba** utiliza el primer recordatorio activo guardado. Si todos están apagados, envía un aviso genérico. Prueba con una compilación nativa que incluya el módulo de notificaciones.

La migración 4 añade horarios locales e índices para el diario y el catálogo. El escáner consulta el código directamente. Progreso carga las mediciones por grupos y limita la gráfica al intervalo visible con seis días previos para el promedio móvil. El reloj del diario se comparte entre pestañas y se suspende en segundo plano.

Ejecuta `npx tsx scripts/benchmark-catalog.ts` para comparar las dos consultas sobre 2.000 alimentos ficticios en SQLite en memoria. La prueba usa Node y no abre los datos del teléfono. Para revisar las dependencias ejecuta `npx expo install --check` y `npx expo-doctor@latest`.

La compilación de prueba 1.3.0 (6) incluye ARM64 y x86_64. Para generar un AAB tras configurar la cuenta, las variables públicas y la firma, ejecuta `npx eas-cli build --platform android --profile production`. Incrementa el código de versión local para cada nueva entrega. Consulta [las verificaciones y los pendientes de publicación](FASE-4-PENDIENTES.md).
