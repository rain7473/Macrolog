import { useSyncExternalStore } from 'react';
import { AppState, type NativeEventSubscription } from 'react-native';
import { nutritionDay } from '@/domain/dates';
import { useLog } from '@/stores/use-log';

// All mounted tabs share a single clock. React updates only if the date string changes.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
let foreground: NativeEventSubscription | undefined;
function tick() {
  clearTimeout(timer);
  for (const notify of listeners) notify();
  if (AppState.currentState === 'active') timer = setTimeout(tick, 60000 - Date.now() % 60000 + 25);
}
function subscribe(notify:()=>void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    foreground = AppState.addEventListener('change',tick);
    tick();
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      clearTimeout(timer);
      foreground?.remove();
    }
  };
}

export function useActiveDay() {
  const settings = useLog(state=>state.settings);
  return useSyncExternalStore(subscribe,()=>nutritionDay(settings));
}
