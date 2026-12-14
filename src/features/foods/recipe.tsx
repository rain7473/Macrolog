import { useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FormChoices, FormInput } from '@/components/forms';
import { Button, Choices, Field, IconButton, PageTitle, Panel, Screen, SectionTitle, T } from '@/components/ui';
import { confirm, safely } from '@/components/feedback';
import { Row } from '@/components/row';
import type { Food, RecipeItem } from '@/domain/models';
import { portion, scale, sum } from '@/domain/nutrition';
import { number, quantities } from '@/i18n/locale';
import { decimal } from '@/schemas/forms';
import { useLog, useRepo } from '@/stores/use-log';
import { usePalette } from '@/theme/palette';

const schema = z.object({
  name: z.string().trim().min(1, 'Ingresa un nombre.').max(100),
  kind: z.enum(['recipe', 'combination']),
  yieldCount: decimal(0.01, 1000),
});
const ingredientQuantity = decimal(0.01, 10000);

export function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const repo = useRepo();
  const recipe = id ? repo.food(id) : null;
  if (id && !recipe) return <Screen bottom><PageTitle back title="Receta no disponible" /></Screen>;
  return <RecipeEditor key={id ?? 'new'} recipe={recipe ?? undefined} />;
}

function RecipeEditor({ recipe }: { recipe?: Food }) {
  const p = usePalette();
  const repo = useRepo();
  const refresh = useLog(state => state.refresh);
  const foods = repo.foods().filter(food => food.kind !== 'recipe' && food.kind !== 'combination');
  const [items, setItems] = useState(recipe?.items ?? []);
  const [query, setQuery] = useState('');
  const [choice, select] = useState('');
  const [quantity, setQuantity] = useState('');
  const [error, setError] = useState('');
  const ingredient = foods.find(food => food.id === choice);
  const matches = foods.filter(food => `${food.name} ${food.brand}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8);
  const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: recipe?.name ?? '', kind: recipe?.kind === 'combination' ? 'combination' : 'recipe',
      yieldCount: recipe ? String(repo.recipeYield(recipe.id)) : '1' },
  });

  function add() {
    const value = ingredientQuantity.safeParse(quantity);
    if (!ingredient || !value.success) {
      setError('Selecciona un ingrediente e ingresa una cantidad válida.');
      return;
    }
    const item: RecipeItem = {
      foodId: ingredient.id, name: ingredient.name, quantity: value.data, basis: ingredient.basis,
      nutrition: portion(ingredient, value.data).total,
    };
    setItems([...items, item]);
    setError('');
    select('');
    setQuantity('');
  }

  return <Screen bottom>
    <PageTitle back title={recipe ? 'Editar receta' : 'Receta o combinación'} detail="Reutiliza alimentos guardados y divide el total en porciones." />
    <FormInput control={form.control} name="name" label="Nombre" />
    <FormChoices control={form.control} name="kind" label="Tipo" items={[
      { value: 'recipe', label: 'Receta' }, { value: 'combination', label: 'Combinación' },
    ]} />
    <FormInput control={form.control} name="yieldCount" label="Porciones que rinde" numeric />
    <SectionTitle title="Ingredientes" />
    {items.length > 0 && <Panel>{items.map((item, index) => (
      <Row key={index} title={item.name} detail={`${number(item.quantity, 2)} ${quantities[item.basis]} · ${number(item.nutrition.kcal)} kcal`}
        right={<IconButton icon={Trash2} label={`Quitar ${item.name}`} onPress={() => setItems(items.filter((_, i) => i !== index))} />} />
    ))}</Panel>}
    {foods.length ? <>
      <Field label="Buscar en el catálogo" value={query} onChangeText={setQuery} />
      <Choices items={matches.map(food => ({ value: food.id, label: food.name }))} value={choice} onChange={select} />
      {ingredient && <Field label={`Cantidad de ${ingredient.name} (${quantities[ingredient.basis]})`} numeric value={quantity} onChangeText={setQuantity} />}
      <Button label="Añadir ingrediente" tone="secondary" icon={Plus} disabled={!ingredient} onPress={add} />
    </> : <T color={p.muted}>Crea un alimento en el catálogo para usarlo como ingrediente.</T>}
    {error && <T color={p.danger} accessibilityLiveRegion="polite">{error}</T>}
    <Button label="Guardar receta" icon={Save} disabled={!items.length} onPress={form.handleSubmit(value => safely(() => {
      repo.saveFood({
        name: value.name, kind: value.kind, brand: '', basis: 'portion', state: 'unspecified', gramsPerServing: null,
        nutrition: scale(sum(items.map(item => item.nutrition)), 1 / value.yieldCount), source: 'calculated',
        sourceNote: 'Totales calculados con las fuentes guardadas para cada ingrediente.',
      }, recipe?.id, { items, yieldCount: value.yieldCount });
      refresh();
      router.back();
    }))} />
    {recipe && <Button label="Eliminar receta" tone="danger" icon={Trash2} onPress={() => confirm(
      '¿Eliminar la receta?', 'Los registros de consumo conservarán sus valores.',
      () => { repo.deleteFood(recipe.id); refresh(); router.back(); },
    )} />}
  </Screen>;
}
