# MacroLog 1.3.0 · Preparación para distribución

13 de diciembre de 2026 · Código de versión de Android 6 · Número de compilación de iOS 6

## Pendientes antes de publicar

- [ ] **Firma y EAS Build.** La CLI de Expo no tiene una sesión iniciada y el repositorio no está vinculado a un proyecto EAS. Vincular con la cuenta propietaria, cargar la configuración pública de Firebase en los entornos preview y production y configurar la clave de carga. Generar el AAB con el perfil production. El APK local está firmado con la clave de depuración de Expo y es para pruebas.
- [ ] **Google Play.** Revisar la política de privacidad, el tratamiento de fotos y datos de salud, las declaraciones de seguridad de datos y el flujo de eliminación de cuenta. El borrado del diario es distinto de eliminar la identidad en Firebase Authentication. Preparar la ficha y probar el AAB firmado en un canal interno. No se subió ningún archivo a la tienda.
- [ ] **iOS.** Se exportó el paquete JavaScript con Firebase. Falta compilar, firmar y ejecutar la aplicación nativa con Xcode o EAS y credenciales de Apple. Probar permisos, horarios, navegación al tocar avisos y arranque en frío.
- [ ] **Dispositivos físicos.** Validar un teléfono ARM64, cámara, escáner, selección de fotos, zonas horarias, reinicio, ahorro de batería, accesibilidad y tiempos de apertura. Comprobar los siete avisos y sus destinos durante una semana completa. Las pruebas locales en Android se hicieron en un emulador x86_64 API 35.
- [ ] **Estimaciones de OpenAI.** Continúa pendiente la activación de la función de la fase 3. Requiere autorizar facturación, configurar el secreto OPENAI_API_KEY en el servidor y desplegar estimateMeal. Se validó el contrato con pruebas locales. No se activó ningún cargo ni se hizo una estimación real.
- [ ] **Dependencias.** npm audit --omit=dev informa de cuatro alertas moderadas en el árbol de css-what mediante css-select y react-native-svg. npm no ofrece una corrección compatible automática. Revisar las versiones compatibles de Expo y probar los iconos y gráficas al actualizar. La auditoría de producción de functions dio cero alertas.

## Validación realizada

- TypeScript estricto y 27 pruebas locales correctas. Incluyen migración desde SQLite v3, horarios, aislamiento de preferencias, consultas por código y paginación de peso.
- Una prueba de integración en emuladores de Firebase y dos pruebas del servidor correctas.
- 21 de 21 comprobaciones de Expo Doctor. Versiones compatibles según Expo. Exportación de Android e iOS con configuración pública de Firebase comprobada.
- Con 2.000 alimentos ficticios en SQLite en memoria, la mediana de 15 consultas pasó de 6,644 ms al cargar el catálogo a 0,053 ms al buscar por código. Resultado de Node en este equipo. Se puede repetir con `npx tsx scripts/benchmark-catalog.ts`.
- APK de prueba arm64-v8a y x86_64 con firma v2 verificada. Actualización desde 1.2.1 en Android conservando el perfil de prueba. Se verificaron la solicitud de permiso, la programación diaria y semanal, la persistencia y la cancelación. Android entregó el recordatorio programado de agua unos 87 segundos después de la hora elegida. El sistema administra el margen de entrega.
- Se corrigió la navegación desde segundo plano. En el APK final se verificó que al pulsar los avisos de prueba de agua y resumen semanal se abren respectivamente el diario y el historial. Al desactivar ambos quedaron cero alarmas programadas para MacroLog.

## Archivo de prueba

`artifacts/MacroLog-1.3.0.apk`

SHA-256 `8622ABFD7749F59B8FA1B9A4F2281B7C6C430C01E95E44DDCBAEDAF0F92EF831`
