import Constants from 'expo-constants';
import { View } from 'react-native';
import { Bell, BookOpen, Clock, Cloud, Database, Target, UserRound } from 'lucide-react-native';
import { router } from 'expo-router';
import { PageTitle, Screen, SectionTitle, T } from '@/components/ui';
import { Row } from '@/components/row';
import { useLog } from '@/stores/use-log';
import { usePalette } from '@/theme/palette';
import { aimOptions } from '@/features/onboarding/profile-fields';

import { useCloud } from '@/stores/cloud';
import { backend } from '@/services/firebase';

export function ProfileScreen() {
  const cloud = useCloud();
  const profile = useLog(state => state.profile);
  const p = usePalette();
  if (!profile) return null;
  return <Screen>
    <PageTitle title="Perfil" />
    <View className="flex-row items-center gap-4">
      <View className="h-14 w-14 items-center justify-center rounded-[18px]" style={{ backgroundColor: p.accentSoft }}>
        <T size={23} weight="heavy" color={p.accent}>{profile.name.slice(0, 1).toLocaleUpperCase('es-PA')}</T>
      </View>
      <View className="flex-1 gap-1">
        <T size={19} weight="strong">{profile.name}</T>
        <T size={13} color={p.muted}>{aimOptions.find(option => option.value === profile.aim)?.label}</T>
      </View>
    </View>
    <View className="gap-1">
      <SectionTitle title="Configuración" />
      {backend && <Row title="Cuenta y sincronización" icon={Cloud}
        detail={cloud.uid ? (cloud.conflicts ? 'Revisar conflictos' : cloud.problem ?? cloud.email ?? 'Mi cuenta') : 'Iniciar sesión o crear cuenta'}
        onPress={() => router.push('/cuenta')} />}
      <Row title="Datos personales" icon={UserRound} detail="Perfil, actividad y peso objetivo" onPress={() => router.push('/settings/personal')} />
      <Row title="Objetivos nutricionales" icon={Target} detail="Energía, macronutrientes y agua" onPress={() => router.push('/settings/objetivos')} />
      <Row title="Preferencias" icon={Clock} detail="Apariencia y cierre del día nutricional" onPress={() => router.push('/settings/preferencias')} />
      <Row title="Recordatorios" icon={Bell} detail="Comidas, agua, peso y resúmenes" onPress={() => router.push('/settings/recordatorios')} />
      <Row title="Mis alimentos" icon={BookOpen} detail="Catálogo, favoritos y recetas" onPress={() => router.push('/food/catalogo')} />
      <Row title="Mis datos" icon={Database} detail="Exportar o eliminar tus datos" onPress={() => router.push('/settings/datos')} />
    </View>
    <T size={12} color={p.muted}>MacroLog · Español (Panamá) · {Constants.expoConfig?.version}</T>
  </Screen>;
}
