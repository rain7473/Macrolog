import { router } from 'expo-router';
import { useCloud, copyGuest } from '@/stores/cloud';
import { backend } from '@/services/firebase';
import { useState } from 'react';
import { View } from 'react-native';
import { Activity, ArrowLeft, ArrowRight, Check } from 'lucide-react-native';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Button, IconButton, PageTitle, Panel, Screen, T } from '@/components/ui';
import { confirm, safely } from '@/components/feedback';
import { usePalette } from '@/theme/palette';
import { profileSchema, targetsSchema } from '@/schemas/forms';
import { estimateGoals } from '@/domain/nutrition';
import { useLog, useRepo } from '@/stores/use-log';
import { ActivityFields, PersonalFields, profileDefaults, TargetFields, targetValues, type ProfileValues, type TargetValues } from './profile-fields';

const titles = ['Tu punto de partida', 'Tu objetivo', 'Tus metas diarias'];
const subtitles = [
  'Configura tu perfil para empezar a usar tu diario nutricional.',
  'Elige lo que quieres conseguir y cómo suele ser tu semana.',
  'Revisa y ajusta los valores antes de abrir tu diario.',
];

export function Onboarding() {
  const p = usePalette();
  const repo = useRepo();
  const refresh = useLog(state => state.refresh);
  const cloud = useCloud();
  const [step, setStep] = useState(0);
  const profile = useForm<ProfileValues, unknown, z.output<typeof profileSchema>>({
    resolver: zodResolver(profileSchema), defaultValues: profileDefaults,
  });
  const goals = useForm<TargetValues, unknown, z.output<typeof targetsSchema>>({
    resolver: zodResolver(targetsSchema), defaultValues: targetValues(),
  });
  const parsed = profileSchema.safeParse(profile.getValues());
  const estimate = parsed.success ? estimateGoals(parsed.data) : null;

  async function advance() {
    if (step === 0 && await profile.trigger(['name', 'age', 'sex', 'height', 'initialWeight', 'targetWeight'])) setStep(1);
    if (step === 1 && await profile.trigger()) {
      const result = estimateGoals(profileSchema.parse(profile.getValues()));
      if (!goals.formState.isDirty) goals.reset(targetValues(result?.targets));
      setStep(2);
    }
  }

  return <Screen bottom key={step}>
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center gap-2">
        <View className="rounded-xl p-2" style={{ backgroundColor: p.accentSoft }}><Activity color={p.accent} size={20} /></View>
        <T size={19} weight="heavy">MacroLog</T>
      </View>
      {step > 0 && <IconButton icon={ArrowLeft} label="Paso anterior" onPress={() => setStep(step - 1)} />}
    </View>
    <View className="flex-row gap-2" accessibilityLabel={`Paso ${step + 1} de 3`}>
      {[0, 1, 2].map(index => <View key={index} className="h-1 flex-1 rounded-full" style={{ backgroundColor: index <= step ? p.accent : p.track }} />)}
    </View>
    <PageTitle title={titles[step] ?? ''} detail={subtitles[step]} />
    {step === 0 && backend && <Button tone="secondary"
      label={cloud.uid ? 'Mi cuenta' : 'Iniciar sesión o crear cuenta'} onPress={() => router.push('/cuenta')} />}
    {step === 0 && cloud.canImport && <Button label="Copiar diario de invitado" disabled={cloud.busy} onPress={() => confirm(
      '¿Copiar a esta cuenta?', 'Tu diario de invitado se copiará a ' + cloud.email + ' y seguirá en este dispositivo.',
      () => safely(copyGuest), 'Copiar', false,
    )} />}
    {step === 0 && <PersonalFields control={profile.control} />}
    {step === 1 && <ActivityFields control={profile.control} />}
    {step === 2 && <>
      <Panel>
        <T size={14} weight="strong">{estimate ? 'Estimación inicial · Mifflin–St Jeor' : 'Configuración manual'}</T>
        <T color={p.muted} size={13}>{estimate
          ? `Metabolismo basal: ${estimate.bmr} kcal · Gasto diario: ${estimate.tdee} kcal`
          : 'Introduce tus metas de energía y macronutrientes. Puedes ajustarlas más adelante.'}</T>
      </Panel>
      <TargetFields control={goals.control} />
    </>}
    {step < 2
      ? <Button label="Continuar" icon={ArrowRight} onPress={() => { void advance(); }} />
      : <Button label="Abrir mi diario" icon={Check} onPress={goals.handleSubmit(targets => safely(() => {
        const value = profileSchema.parse(profile.getValues());
        repo.onboard(value, targets);
        refresh();
      }))} />}
  </Screen>;
}
