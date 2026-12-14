import type { PropsWithChildren, ReactNode, Ref } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps, type TextProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, type LucideIcon } from 'lucide-react-native';
import { router } from 'expo-router';
import { usePalette } from '@/theme/palette';

const fonts = {
  normal: 'JakartaRegular', medium: 'JakartaMedium', strong: 'JakartaBold', heavy: 'JakartaExtraBold',
};

export function T({ children, size = 14, weight = 'normal', color, style, ...props }: TextProps & {
  size?: number; weight?: keyof typeof fonts; color?: string;
}) {
  const palette = usePalette();
  return <Text {...props} style={[{ color: color ?? palette.text, fontFamily: fonts[weight], fontSize: size, lineHeight: Math.ceil(size * 1.35) }, style]}>{children}</Text>;
}

export function Screen({ children, scroll = true, bottom = false }: PropsWithChildren<{ scroll?: boolean; bottom?: boolean }>) {
  const p = usePalette();
  const edges = bottom ? ['top', 'left', 'right', 'bottom'] as const : ['top', 'left', 'right'] as const;
  return <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={edges}>
    {scroll
      ? <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.page}>{children}</ScrollView>
      : <View style={[styles.page, { flex: 1 }]}>{children}</View>}
  </SafeAreaView>;
}

export function PageTitle({ title, detail, back = false, right }: { title: string; detail?: string; back?: boolean; right?: ReactNode }) {
  const p = usePalette();
  return <View className="flex-row items-start gap-3">
    {back && <IconButton icon={ArrowLeft} label="Volver" onPress={() => router.back()} />}
    <View className="flex-1 gap-1">
      <T size={30} weight="heavy" accessibilityRole="header" style={{ letterSpacing: -1.3 }}>{title}</T>
      {detail && <T color={p.muted} size={13}>{detail}</T>}
    </View>
    {right}
  </View>;
}

export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  return <View className="flex-row items-center justify-between gap-2">
    <T size={19} weight="strong" accessibilityRole="header" style={{ letterSpacing: -0.45, flexShrink: 1 }}>{title}</T>{right}
  </View>;
}

export function Button({ label, icon: Icon, onPress, tone = 'primary', busy = false, disabled = false }: {
  label: string; icon?: LucideIcon; onPress: () => void;
  tone?: 'primary' | 'secondary' | 'danger' | 'quiet'; busy?: boolean; disabled?: boolean;
}) {
  const p = usePalette();
  const color = tone === 'primary' ? p.onAccent : tone === 'danger' ? p.danger : tone === 'quiet' ? p.accent : p.text;
  const backgroundColor = tone === 'primary' ? p.accent : tone === 'quiet' ? 'transparent' : p.raised;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy }} onPress={onPress} disabled={busy || disabled}
    className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-2xl px-4 py-2.5 active:opacity-60"
    style={{ backgroundColor, opacity: busy || disabled ? 0.55 : undefined }}>
    {busy ? <ActivityIndicator color={color} /> : Icon && <Icon color={color} size={18} strokeWidth={2.25} />}
    <T size={14} weight="strong" color={color} style={{ textAlign: 'center' }}>{label}</T>
  </Pressable>;
}

export function IconButton({ icon: Icon, label, onPress, accent = false, disabled = false }: {
  icon: LucideIcon; label: string; onPress: () => void; accent?: boolean; disabled?: boolean;
}) {
  const p = usePalette();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    onPress={onPress} disabled={disabled} className="h-11 w-11 items-center justify-center rounded-[14px] active:opacity-60"
    style={{ backgroundColor: accent ? p.accentSoft : p.raised, opacity: disabled ? 0.5 : undefined }}>
    <Icon size={20} color={accent ? p.accent : p.text} strokeWidth={2} />
  </Pressable>;
}

export function Panel({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  const p = usePalette();
  return <View className="gap-4 rounded-[24px] p-5" style={[{ backgroundColor: p.surface }, style]}>{children}</View>;
}

export function Field({ label, error, numeric, ...props }: TextInputProps & {
  label: string; error?: string; numeric?: boolean; ref?: Ref<TextInput>;
}) {
  const p = usePalette();
  return <View className="gap-2">
    <T size={13} weight="strong">{label}</T>
    <TextInput {...props} accessibilityLabel={label} keyboardType={numeric ? 'decimal-pad' : props.keyboardType}
      placeholderTextColor={p.subtle} selectionColor={p.accent}
      style={[styles.input, { color: p.text, backgroundColor: p.surface, borderColor: error ? p.danger : p.line }, props.style]} />
    {error && <T color={p.danger} size={12} accessibilityLiveRegion="polite">{error}</T>}
  </View>;
}

export function Choices<V extends string>({ items, value, onChange }: {
  items: readonly { value: V; label: string }[]; value: V; onChange: (value: V) => void;
}) {
  const p = usePalette();
  return <View className="flex-row flex-wrap gap-2">
    {items.map(item => {
      const selected = item.value === value;
      return <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onChange(item.value)}
        className="min-h-[44px] justify-center rounded-[14px] px-3 py-2 active:opacity-60"
        style={{ backgroundColor: selected ? p.accentSoft : p.raised }}>
        <T size={12} weight="strong" color={selected ? p.accent : p.muted}>{item.label}</T>
      </Pressable>;
    })}
  </View>;
}

export function Empty({ icon: Icon, title, detail }: { icon: LucideIcon; title: string; detail: string }) {
  const p = usePalette();
  return <View className="items-center gap-2 px-4 py-6">
    <View className="mb-1 rounded-2xl p-3" style={{ backgroundColor: p.accentSoft }}><Icon color={p.accent} size={22} /></View>
    <T size={15} weight="strong" style={{ textAlign: 'center' }}>{title}</T>
    <T size={13} color={p.muted} style={{ textAlign: 'center' }}>{detail}</T>
  </View>;
}

export const styles = StyleSheet.create({
  page: { paddingHorizontal: 22, paddingTop: 17, paddingBottom: 30, gap: 23, width: '100%', maxWidth: 640, alignSelf: 'center' },
  input: { minHeight: 50, borderRadius: 14, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 10, fontFamily: 'JakartaMedium', fontSize: 15 },
});
