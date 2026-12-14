import { Save, Trash2, Utensils } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Button, Empty, PageTitle, Screen } from '@/components/ui';
import { confirm, safely } from '@/components/feedback';
import { foodSchema } from '@/schemas/forms';
import { useLog, useRepo } from '@/stores/use-log';
import type { Food } from '@/domain/models';
import { FoodFields, foodValues, type FoodValues } from './food-fields';

function FoodEditor({ food }: { food?: Food }) {
  const repo = useRepo();
  const refresh = useLog(state => state.refresh);
  const form = useForm<FoodValues, unknown, z.output<typeof foodSchema>>({
    resolver: zodResolver(foodSchema), defaultValues: foodValues(food),
  });
  return <Screen bottom>
    <PageTitle back title={food ? 'Editar alimento' : 'Nuevo alimento'} detail="Los cambios se aplicarán en los registros nuevos." />
    <FoodFields control={form.control} onBasisChange={() => {
      form.setValue('nutrition', foodValues().nutrition);
      form.setValue('gramsPerServing', '');
      form.setValue('source', 'manual');
      form.setValue('sourceNote', '');
    }} />
    <Button label="Guardar en el catálogo" icon={Save} onPress={form.handleSubmit(value => safely(() => {
      repo.saveFood({ ...value, gramsPerServing: value.basis === 'grams' ? null : value.gramsPerServing }, food?.id);
      refresh();
      router.back();
    }))} />
    {food && <Button label="Eliminar del catálogo" icon={Trash2} tone="danger" onPress={() => confirm(
      '¿Eliminar del catálogo?', 'Los registros existentes conservarán sus valores y fechas.',
      () => { repo.deleteFood(food.id); refresh(); router.back(); },
    )} />}
  </Screen>;
}

export function FoodScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const repo = useRepo();
  const food = id ? repo.food(id) : null;
  if (id && !food) return <Screen bottom>
    <PageTitle back title="Alimento" /><Empty icon={Utensils} title="Alimento no disponible" detail="Vuelve al catálogo para elegir otro." />
  </Screen>;
  return <FoodEditor key={id ?? 'new'} food={food ?? undefined} />;
}
