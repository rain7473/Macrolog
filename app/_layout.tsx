import '../global.css';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { Button, Screen, T } from '@/components/ui';
import { initializeLog, useLog } from '@/stores/use-log';
import { usePalette } from '@/theme/palette';

import { useReminders } from '@/hooks/use-reminders';
import { logout, retryCloud, useCloud } from '@/stores/cloud';

function Navigation() {
  const profile = useLog(state => state.profile);
  const p = usePalette();
  const { uid, switching, problem, ready } = useCloud();
  const [dbReady, setReady] = useState(false);
  const [failure, setFailure] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    JakartaRegular: PlusJakartaSans_400Regular, JakartaMedium: PlusJakartaSans_500Medium,
    JakartaBold: PlusJakartaSans_700Bold, JakartaExtraBold: PlusJakartaSans_800ExtraBold,
  });

  function start() {
    setFailure(false);
    initializeLog().then(() => setReady(true)).catch(() => setFailure(true));
  }

  useEffect(start, []);
  useReminders(dbReady && !switching && (fontsLoaded || !!fontError) && (!uid || !!profile || ready));
  return <>
    <StatusBar style={p.dark ? 'light' : 'dark'} />
    {uid && (switching || (!profile && !ready)) && problem ? <Screen bottom>
      <T size={20} weight="strong">No pudimos recuperar tu diario</T>
      <T>{problem}</T>
      <Button label="Reintentar" onPress={() => void retryCloud()} />
      <Button tone="secondary" label="Cerrar sesión" onPress={() => void logout()} />
    </Screen> : failure ? <Screen scroll={false}>
      <View className="flex-1 justify-center gap-4">
        <T size={24} weight="strong">MacroLog no pudo abrirse</T>
        <T color={p.muted}>Intenta volver a cargar la base de datos del dispositivo.</T>
        <Button label="Reintentar" onPress={start} />
      </View>
    </Screen> : !dbReady || switching || (!!uid && !profile && !ready) || (!fontsLoaded && !fontError) ? <View className="flex-1 items-center justify-center" style={{ backgroundColor: p.bg }}>
      <ActivityIndicator color={p.accent} accessibilityLabel="Cargando MacroLog" />
    </View> : <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.bg }, animation: 'slide_from_right' }}>
      <Stack.Protected guard={!profile}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={!!profile}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="food" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="body" />
      </Stack.Protected>
      <Stack.Screen name="cuenta" />
    </Stack>}
  </>;
}

export default function RootLayout() {
  return <SafeAreaProvider><Navigation /></SafeAreaProvider>;
}
