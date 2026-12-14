import { Save } from 'lucide-react-native';
import { router } from 'expo-router';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { FormChoices, FormInput } from '@/components/forms';
import { Button, PageTitle, Screen } from '@/components/ui';
import { safely } from '@/components/feedback';
import { settingsSchema } from '@/schemas/forms';
import { useLog, useRepo } from '@/stores/use-log';

export function Preferences() {
  const repo = useRepo();
  const refresh = useLog(state => state.refresh);
  const settings = useLog(state => state.settings);
  const openDate = useLog(state => state.openDate);
  const form = useForm<z.input<typeof settingsSchema>>({ resolver: zodResolver(settingsSchema), defaultValues: settings });
  const cutoff = useWatch({ control: form.control, name: 'cutoff' });

  return <Screen bottom>
    <PageTitle back title="Preferencias" detail="El cierre usa la hora local de este dispositivo." />
    <FormChoices control={form.control} name="theme" label="Apariencia" items={[
      { value: 'system', label: 'Sistema' }, { value: 'dark', label: 'Oscuro' }, { value: 'light', label: 'Claro' },
    ]} />
    <FormChoices control={form.control} name="cutoff" label="Cierre del día nutricional" items={[
      { value: 'midnight', label: 'Medianoche' }, { value: 'custom', label: 'Hora personalizada' }, { value: 'manual', label: 'Manual' },
    ]} />
    {cutoff === 'custom' && <FormInput control={form.control} name="cutoffTime" label="Hora de cierre (HH:MM)" placeholder="04:00" />}
    <Button label="Guardar preferencias" icon={Save} onPress={form.handleSubmit(value => safely(() => {
      repo.setSettings({ ...settings, ...value });
      if (settings.cutoff !== value.cutoff || settings.cutoffTime !== value.cutoffTime) openDate(null);
      refresh();
      router.back();
    }))} />
  </Screen>;
}
