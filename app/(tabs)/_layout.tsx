import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { CalendarDays, ChartNoAxesCombined, House, Plus, UserRound } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '@/theme/palette';

export default function TabsLayout() {
  const p = usePalette();
  const { bottom } = useSafeAreaInsets();
  return <Tabs screenOptions={{
    headerShown: false, tabBarHideOnKeyboard: true,
    tabBarStyle: {
      backgroundColor: p.surface, borderTopColor: p.line,
      paddingTop: 6, paddingBottom: Math.max(bottom, 7), height: 64 + bottom,
    },
    tabBarActiveTintColor: p.accent, tabBarInactiveTintColor: p.muted,
    tabBarLabelStyle: { fontFamily: 'JakartaBold', fontSize: 10 },
    sceneStyle: { backgroundColor: p.bg },
  }}>
    <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: ({ color }) => <House color={color} size={21} /> }} />
    <Tabs.Screen name="historial" options={{ title: 'Historial', tabBarIcon: ({ color }) => <CalendarDays color={color} size={21} /> }} />
    <Tabs.Screen name="registrar" options={{ title: 'Registrar', tabBarAccessibilityLabel: 'Registrar alimento',
      tabBarIcon: () => <View className="h-9 w-12 items-center justify-center rounded-[13px]" style={{ backgroundColor: p.accent }}>
        <Plus color={p.onAccent} size={22} strokeWidth={2.7} />
      </View> }} />
    <Tabs.Screen name="progreso" options={{ title: 'Progreso', tabBarIcon: ({ color }) => <ChartNoAxesCombined color={color} size={21} /> }} />
    <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: ({ color }) => <UserRound color={color} size={21} /> }} />
  </Tabs>;
}
