import { useColorScheme } from 'react-native';
import { useLog } from '@/stores/use-log';

const dark = {
  bg: '#101512', surface: '#171E1A', raised: '#202A24', line: '#2B3730',
  text: '#F2F6F1', muted: '#A3B2A8', subtle: '#85958B', accent: '#66E6AD',
  accentSoft: '#1B382B', onAccent: '#0D2D1E', danger: '#FF9B9D',
  protein: '#78DDB7', carbs: '#EAC68B', fat: '#C3B5F1', water: '#9BCFFF',
  track: '#303E35', dark: true,
};
const light: typeof dark = {
  bg: '#F7F9F6', surface: '#FFFFFF', raised: '#EAF0EB', line: '#D9E3DC',
  text: '#14251B', muted: '#435B4D', subtle: '#596E61', accent: '#007548',
  accentSoft: '#DDF3E6', onAccent: '#FFFFFF', danger: '#A92536',
  protein: '#09865D', carbs: '#946211', fat: '#6F52AA', water: '#235FA4',
  track: '#DFE9E2', dark: false,
};

export function usePalette() {
  const system = useColorScheme();
  const preference = useLog(state => state.settings.theme);
  return (preference === 'system' ? system : preference) === 'light' ? light : dark;
}

export type Palette = typeof dark;
