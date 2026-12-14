import { Save } from 'lucide-react-native';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Button, PageTitle, Screen } from '@/components/ui';
import { safely } from '@/components/feedback';
import { ActivityFields, PersonalFields, type ProfileValues } from '@/features/onboarding/profile-fields';
import { profileSchema } from '@/schemas/forms';
import { useLog, useRepo } from '@/stores/use-log';

export function PersonalScreen() {
  const profile = useLog(state => state.profile);
  const repo = useRepo();
  const refresh = useLog(state => state.refresh);
  const form = useForm<ProfileValues, unknown, z.output<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: profile ? {
      ...profile, age: String(profile.age), height: String(profile.height), initialWeight: String(profile.initialWeight),
      targetWeight: String(profile.targetWeight), sessions: String(profile.sessions),
    } : undefined,
  });
  return <Screen bottom>
    <PageTitle back title="Datos personales" />
    <PersonalFields control={form.control} />
    <ActivityFields control={form.control} />
    <Button label="Guardar perfil" icon={Save} onPress={form.handleSubmit(value => safely(() => {
      repo.updateProfile(value);
      refresh();
      router.back();
    }))} />
  </Screen>;
}
