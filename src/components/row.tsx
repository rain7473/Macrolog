import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { usePalette } from '@/theme/palette';
import { T } from './ui';

export function Row({ title, detail, icon: Icon, right, onPress, divide = true }: {
  title: string; detail?: string; icon?: LucideIcon; right?: ReactNode; onPress?: () => void; divide?: boolean;
}) {
  const p = usePalette();
  const content = <>
    {Icon && <View className="h-10 w-10 items-center justify-center rounded-[13px]" style={{ backgroundColor: p.accentSoft }}>
      <Icon size={18} color={p.accent} />
    </View>}
    <View className="flex-1 gap-1">
      <T weight="strong" size={14}>{title}</T>
      {detail && <T size={12} color={p.muted}>{detail}</T>}
    </View>
    {right}
    {onPress && !right && <ChevronRight size={17} color={p.muted} />}
  </>;
  const style = { borderBottomWidth: divide ? 1 : 0, borderBottomColor: p.line };
  const className = 'min-h-[58px] flex-row items-center gap-3 py-3';
  return onPress
    ? <Pressable className={`${className} active:opacity-60`} style={style} accessibilityRole="button" onPress={onPress}>{content}</Pressable>
    : <View className={className} style={style}>{content}</View>;
}
