import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { calendarDays, localDate, shiftMonth } from '@/domain/dates';
import { formatDate } from '@/i18n/locale';
import { usePalette } from '@/theme/palette';
import { IconButton, T } from './ui';

export function Calendar({ month, date, marked, onMonth, onSelect }: {
  month: string; date: string; marked?: Set<string>; onMonth: (day: string) => void; onSelect: (day: string) => void;
}) {
  const p = usePalette();
  const today = localDate();
  return <View className="gap-3">
    <View className="flex-row items-center justify-between">
      <IconButton icon={ChevronLeft} label="Mes anterior" onPress={() => onMonth(shiftMonth(month, -1))} />
      <T weight="strong" size={15} style={{ textTransform: 'capitalize' }}>{formatDate(month, { month: 'long', year: 'numeric' })}</T>
      <IconButton icon={ChevronRight} label="Mes siguiente" onPress={() => onMonth(shiftMonth(month, 1))} />
    </View>
    <View className="flex-row flex-wrap">
      {['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map(label => (
        <View key={label} style={{ width: '14.2857%', alignItems: 'center', marginBottom: 5 }}>
          <T size={11} color={p.muted} weight="strong">{label}</T>
        </View>
      ))}
      {calendarDays(month).map(day => {
        const selected = date === day;
        const current = month.slice(0, 7) === day.slice(0, 7);
        const color = selected ? p.onAccent : day === today ? p.accent : current ? p.text : p.subtle;
        return <Pressable key={day} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={formatDate(day, { dateStyle: 'full' })}
          onPress={() => onSelect(day)} style={({ pressed }) => ({
            width: '14.2857%', minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1,
          })}>
          <View className="h-[38px] min-w-[36px] items-center justify-center rounded-xl" style={{ backgroundColor: selected ? p.accent : 'transparent' }}>
            <T size={13} color={color} weight={selected || today === day ? 'strong' : 'medium'}>{Number(day.slice(-2))}</T>
            {marked?.has(day) && <View className="absolute bottom-1 h-1 w-1 rounded-full" style={{ backgroundColor: selected ? p.onAccent : p.accent }} />}
          </View>
        </Pressable>;
      })}
    </View>
  </View>;
}

export function DateModal({ date, onSelect, onClose }: { date: string; onSelect: (day: string) => void; onClose: () => void }) {
  const [month, setMonth] = useState(date);
  const p = usePalette();
  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, backgroundColor: '#0000009C' }}>
      <View className="w-full max-w-[400px] gap-4 rounded-[24px] p-4" style={{ backgroundColor: p.surface }}>
        <View className="flex-row items-center justify-between">
          <T size={18} weight="strong">Elegir fecha</T><IconButton icon={X} label="Cerrar calendario" onPress={onClose} />
        </View>
        <Calendar date={date} month={month} onMonth={setMonth} onSelect={day => { onSelect(day); onClose(); }} />
      </View>
    </SafeAreaView>
  </Modal>;
}
