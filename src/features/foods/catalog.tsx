import { useMemo, useState } from 'react';
import { View, FlatList } from 'react-native';
import { BookOpen, Pencil, Plus, Star } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Choices, Empty, Field, IconButton, PageTitle, Screen } from '@/components/ui';
import { safely } from '@/components/feedback';
import { Row } from '@/components/row';
import { kinds, sourceNames } from '@/i18n/locale';
import { useLog, useRepo } from '@/stores/use-log';

const filters = [
  { value: 'all', label: 'Todos' }, { value: 'favorite', label: 'Favoritos' }, { value: 'recent', label: 'Recientes' },
  { value: 'commercial', label: 'Comerciales' }, { value: 'restaurant', label: 'Restaurantes' },
  { value: 'recipe', label: 'Recetas' }, { value: 'combination', label: 'Combinaciones' },
] as const;

const normalize = (input: string) => input.toLocaleLowerCase('es-PA').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function Catalog() {
  const repo = useRepo();
  const refresh = useLog(state => state.refresh);
  const revision = useLog(state => state.revision);
  const { day, pick } = useLocalSearchParams<{ day?: string; pick?: string }>();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<typeof filters[number]['value']>('all');
  const catalog = useMemo(() => repo.foods().map(food => ({
    ...food, search: normalize([food.name, food.brand, food.barcode].join(' ')),
  })), [repo, revision]);
  const needle = normalize(query.trim());
  let foods = catalog.filter(food => food.search.includes(needle));
  if (filter === 'favorite') foods = foods.filter(food => food.favorite);
  else if (filter === 'recent') foods = foods.filter(food => food.lastUsed).sort((a, b) => (b.lastUsed ?? '').localeCompare(a.lastUsed ?? ''));
  else if (filter !== 'all') foods = foods.filter(food => food.kind === filter);
  return <Screen scroll={false} bottom>
    <PageTitle back title="Mi catálogo" detail={pick ? 'Elige un alimento para registrar.' : 'Organiza y reutiliza tus alimentos.'} />
    <Field label="Buscar alimento" value={query} onChangeText={setQuery} placeholder="Nombre, marca o código" />
    <Choices items={filters} value={filter} onChange={setFilter} />
    <FlatList style={{ flex: 1 }} data={foods} keyExtractor={food => food.id} keyboardShouldPersistTaps="handled"
      ListEmptyComponent={<Empty icon={BookOpen} title={catalog.length ? 'Sin coincidencias' : 'Tu catálogo está vacío'}
        detail={catalog.length ? 'Prueba otra búsqueda o filtro.' : 'Crea un alimento con tu etiqueta o guarda uno desde el diario.'} />}
      renderItem={({ item }) => {
        const edit = () => router.push({ pathname: item.kind === 'recipe' || item.kind === 'combination' ? '/food/receta' : '/food/alimento', params: { id: item.id } });
        return <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <Row title={item.name} detail={[item.brand, kinds[item.kind], sourceNames[item.source]].filter(Boolean).join(' · ')}
              onPress={pick ? () => router.push({ pathname: '/food/entrada', params: { foodId: item.id, ...(day ? { day } : {}) } }) : edit} />
          </View>
          {pick && <IconButton icon={Pencil} label={`Editar ${item.name}`} onPress={edit} />}
          <IconButton icon={Star} label={item.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'} accent={item.favorite}
            onPress={() => safely(() => { repo.toggleFavorite(item.id); refresh(); })} />
        </View>;
      }} />
    <View className="gap-2">
      <Button label="Nuevo alimento" icon={Plus} onPress={() => router.push('/food/alimento')} />
      <Button label="Crear receta o combinación" tone="secondary" onPress={() => router.push('/food/receta')} />
    </View>
  </Screen>;
}
