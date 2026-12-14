import { View } from 'react-native';
import { Apple, Coffee, Moon, Plus, Sandwich } from 'lucide-react-native';
import { router } from 'expo-router';
import { IconButton, SectionTitle, T } from '@/components/ui';
import { Row } from '@/components/row';
import { MEALS, type Entry } from '@/domain/models';
import { mealNames, number, quantities } from '@/i18n/locale';
import { usePalette } from '@/theme/palette';

const icons = { breakfast: Coffee, lunch: Sandwich, dinner: Moon, snack: Apple };

export function Meals({ entries, day }: { entries: Entry[]; day: string }) {
  const p = usePalette();
  return <View className="gap-3">
    <SectionTitle title="Comidas" right={<T color={p.muted} size={12}>{entries.length} {entries.length === 1 ? 'registro' : 'registros'}</T>} />
    {MEALS.map(meal => {
      const items = entries.filter(entry => entry.meal === meal);
      const Icon = icons[meal];
      return <View key={meal} className="gap-1 pb-2" style={{ borderBottomColor: p.line, borderBottomWidth: 1 }}>
        <View className="flex-row items-center gap-3">
          <View className="h-10 w-10 items-center justify-center rounded-[13px]" style={{ backgroundColor: p.raised }}><Icon color={p.accent} size={18} /></View>
          <View className="flex-1 gap-0.5">
            <T weight="strong" size={14}>{mealNames[meal]}</T>
            <T size={11} color={p.muted}>{items.length ? `${number(items.reduce((sum, item) => sum + item.total.kcal, 0), 0)} kcal` : 'Sin alimentos registrados'}</T>
          </View>
          <IconButton icon={Plus} label={`Registrar en ${mealNames[meal]}`} onPress={() => router.push({ pathname: '/food/entrada', params: { day, meal } })} />
        </View>
        {items.map(entry => <Row key={entry.id} title={entry.name}
          detail={[`${number(entry.quantity, 2)} ${quantities[entry.basis]}`, entry.brand, entry.source === 'estimate' && 'Estimación'].filter(Boolean).join(' · ')}
          onPress={() => router.push({ pathname: '/food/entrada', params: { id: entry.id } })}
          right={<T color={p.muted} size={12} weight="strong">{number(entry.total.kcal, 0)} kcal</T>} divide={false} />)}
      </View>;
    })}
  </View>;
}
