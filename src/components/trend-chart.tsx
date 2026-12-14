import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { formatDate, number } from '@/i18n/locale';
import { usePalette } from '@/theme/palette';
import { T } from './ui';

export type Point = { date: string; value: number | null };

export function TrendChart({ points, selected, onSelect, unit, mode = 'line' }: {
  points: Point[]; selected: string; onSelect: (day: string) => void; unit: string; mode?: 'line' | 'bar';
}) {
  const [width, setWidth] = useState(0);
  const p = usePalette();
  const height = 112;
  const actual = points.filter(point => point.value !== null);
  const values = actual.map(point => point.value ?? 0);
  const min = mode === 'bar' || values.length === 0 ? 0 : Math.min(...values) - 0.2;
  const max = values.length === 0 ? 1 : Math.max(...values) + (mode === 'bar' ? 0 : 0.2);
  const step = width / Math.max(1, points.length);
  const x = (index: number) => step * (index + 0.5);
  const y = (value: number) => height - 8 - (height - 18) * (value - min) / Math.max(max - min, 0.01);
  const line = points.flatMap((point, index) => point.value === null ? [] : [`${x(index)},${y(point.value)}`]).join(' ');
  const current = points.find(point => point.date === selected);
  return <View className="gap-2">
    <View className="flex-row items-center justify-between">
      <T size={12} color={p.muted}>{current ? formatDate(current.date) : 'Toca un día'}</T>
      <T size={14} weight="strong" color={p.accent}>{current?.value != null ? `${number(current.value)} ${unit}` : '—'}</T>
    </View>
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ height }}>
      {width > 0 && <>
        <Svg width={width} height={height} style={{ position: 'absolute' }} aria-hidden>
          {[12, 56, 104].map(v => <Line key={v} x1={0} y1={v} x2={width} y2={v} stroke={p.line} strokeDasharray="3 4" />)}
          {mode === 'line' && <Polyline points={line} fill="none" stroke={p.accent} strokeWidth={2.5} />}
          {points.map((point, i) => point.value === null ? null : mode === 'bar'
            ? <Line key={point.date} x1={x(i)} x2={x(i)} y1={Math.min(y(point.value), 102)} y2={104}
              stroke={point.date === selected ? p.accent : p.protein} opacity={point.date === selected ? 1 : 0.48}
              strokeWidth={Math.min(step * 0.62, 16)} strokeLinecap="round" />
            : <Circle key={point.date} cx={x(i)} cy={y(point.value)} r={point.date === selected ? 5 : 3}
              fill={p.accent} stroke={p.surface} strokeWidth={1} />)}
        </Svg>
        <View className="flex-1 flex-row">
          {points.map(point => <Pressable key={point.date} style={{ flex: 1 }} accessibilityRole="button"
            accessibilityLabel={`${formatDate(point.date)}. ${point.value === null ? 'Sin datos' : `${number(point.value)} ${unit}`}`}
            accessibilityState={{ selected: point.date === selected }} onPress={() => onSelect(point.date)} />)}
        </View>
      </>}
    </View>
    <View className="flex-row justify-between">
      {[points[0], points[points.length - 1]].map((edge, index) => edge && <T key={index} size={10} color={p.muted}>
        {formatDate(edge.date, { day: 'numeric', month: 'short' })}
      </T>)}
    </View>
  </View>;
}
