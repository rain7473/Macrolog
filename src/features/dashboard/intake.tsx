import { View, useWindowDimensions } from 'react-native';
import { Flame } from 'lucide-react-native';
import { CalorieRing } from '@/components/ring';
import { Panel, T } from '@/components/ui';
import type { Nutrition, Targets } from '@/domain/models';
import { number } from '@/i18n/locale';
import { usePalette } from '@/theme/palette';

export function Intake({ total, goal }: { total: Nutrition; goal: Targets }) {
  const p = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const ringSize = width <= 350 ? 126 : 148;
  const remaining = goal.kcal - total.kcal;
  const macros = [
    { key: 'protein', label: 'Proteína', color: p.protein },
    { key: 'carbs', label: 'Carbos', color: p.carbs },
    { key: 'fat', label: 'Grasa', color: p.fat },
  ] as const;

  return <Panel style={{ gap: 17 }}>
    <View className="flex-row items-center gap-2">
      <Flame color={p.accent} size={18} />
      <T size={16} weight="strong">Balance energético</T>
    </View>
    <View className="items-center justify-center gap-4" style={{ flexDirection: fontScale > 1.35 ? 'column' : 'row' }}>
      <CalorieRing kcal={total.kcal} target={goal.kcal} size={ringSize} />
      <View className="flex-1 gap-3">
        <View className="gap-0.5">
          <T size={12} color={p.muted}>Meta diaria</T>
          <T size={18} weight="strong" style={{ letterSpacing: -0.5 }}>{number(goal.kcal, 0)} <T color={p.muted} size={11}>kcal</T></T>
        </View>
        <View className="gap-0.5">
          <T size={12} color={p.muted}>{remaining < 0 ? 'Por encima de la meta' : 'Disponibles'}</T>
          <T size={18} weight="strong" color={remaining < 0 ? p.carbs : p.accent}>{number(Math.abs(remaining), 0)} <T color={p.muted} size={11}>kcal</T></T>
        </View>
      </View>
    </View>
    <View style={{ height: 1, backgroundColor: p.line }} />
    <View className="gap-3" style={{ flexDirection: fontScale > 1.2 || width < 330 ? 'column' : 'row' }}>
      {macros.map(({ key, label, color }) => {
        const consumed = total[key];
        const target = goal[key];
        if (consumed === null) return <View key={key} className="flex-1 gap-1.5" accessible
          accessibilityLabel={label + ', datos incompletos. Meta de ' + number(target) + ' gramos.'}>
          <T size={12} weight="strong" color={color}>{label}</T>
          <T size={12} weight="strong">— / {number(target)} g</T>
          <T size={10} color={p.muted}>Datos incompletos</T>
        </View>;
        const left = target - consumed;
        return <View className="flex-1 gap-1.5" key={key} accessible
          accessibilityLabel={`${label}, ${number(consumed)} gramos consumidos, ${number(Math.abs(left))} ${left < 0 ? 'sobre la meta' : 'restantes'}`}>
          <T size={12} weight="strong" color={color}>{label}</T>
          <View className="h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: p.track }}>
            <View className="h-full rounded-full" style={{ backgroundColor: color, width: `${Math.min(1, consumed / target) * 100}%` }} />
          </View>
          <T size={12} weight="strong">{number(consumed)}<T color={p.muted} size={10}> / {number(target)} g</T></T>
          <T size={10} color={p.muted}>{number(Math.abs(left))} g {left < 0 ? 'sobre meta' : 'restantes'}</T>
        </View>;
      })}
    </View>
  </Panel>;
}
