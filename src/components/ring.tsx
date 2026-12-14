import { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { ReduceMotion, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { number } from '@/i18n/locale';
import { usePalette } from '@/theme/palette';
import { T } from './ui';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const radius = 64;
const circumference = 2 * Math.PI * radius;

export function CalorieRing({ kcal, target, size }: { kcal: number; target: number; size: number }) {
  const p = usePalette();
  const progress = useSharedValue(0);
  useEffect(() => { progress.value = withTiming(Math.min(1, kcal / target), { duration: 450, reduceMotion: ReduceMotion.System }); }, [kcal, target, progress]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: circumference * (1 - progress.value) }));
  return <View style={{ width: size, height: size }} className="items-center justify-center"
    accessible accessibilityLabel={`${number(kcal, 0)} de ${number(target, 0)} kilocalorías consumidas`}>
    <Svg viewBox="0 0 152 152" width={size} height={size} style={{ position: 'absolute' }} aria-hidden>
      <Circle cx={76} cy={76} r={radius} stroke={p.track} fill="none" strokeWidth={10} />
      {kcal > 0 && <AnimatedCircle animatedProps={animatedProps} cx={76} cy={76} r={radius} stroke={p.accent} fill="none"
        strokeWidth={10} strokeLinecap="round" strokeDasharray={circumference} rotation={-90} origin="76, 76" />}
    </Svg>
    <T size={size < 140 ? 24 : 31} weight="heavy" style={{ letterSpacing: -1.15 }} numberOfLines={1}>{number(kcal, 0)}</T>
    <T size={11} color={p.muted} weight="medium">kcal consumidas</T>
  </View>;
}
