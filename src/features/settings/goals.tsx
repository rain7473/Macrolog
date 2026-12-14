import { Calculator, Save } from 'lucide-react-native';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Button, PageTitle, Panel, Screen, T } from '@/components/ui';
import { safely } from '@/components/feedback';
import { estimateGoals } from '@/domain/nutrition';
import { TargetFields, targetValues, type TargetValues } from '@/features/onboarding/profile-fields';
import { useActiveDay } from '@/hooks/use-day';
import { targetsSchema } from '@/schemas/forms';
import { targetFor, useLog, useRepo } from '@/stores/use-log';
import { usePalette } from '@/theme/palette';

export function GoalsScreen() {
  const p = usePalette();
  const repo = useRepo();
  const profile = useLog(state => state.profile);
  const goals = useLog(state => state.goals);
  const refresh = useLog(state => state.refresh);
  const active = useActiveDay();
  const target = targetFor(goals, active);
  const form = useForm<TargetValues, unknown, z.output<typeof targetsSchema>>({
    resolver: zodResolver(targetsSchema), defaultValues: targetValues(target),
  });
  const estimate = profile ? estimateGoals({ ...profile, initialWeight: repo.weights()[0]?.kg ?? profile.initialWeight }) : null;
  return <Screen bottom>
    <PageTitle back title="Objetivos nutricionales" detail="Las metas guardadas se aplican desde el día nutricional actual." />
    {estimate && <Panel>
      <T weight="strong">Estimación con tu peso actual</T>
      <T color={p.muted} size={13}>{estimate.bmr} kcal de metabolismo basal · {estimate.tdee} kcal de gasto diario estimado.</T>
      <Button label="Usar metas estimadas" icon={Calculator} tone="secondary" onPress={() => form.reset(targetValues(estimate.targets))} />
    </Panel>}
    <TargetFields control={form.control} />
    <Button label="Guardar objetivos" icon={Save} onPress={form.handleSubmit(value => safely(() => {
      repo.setTargets(value, active);
      refresh();
      router.back();
    }))} />
  </Screen>;
}
