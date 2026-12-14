import { useEffect } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useLog } from '@/stores/use-log';
import { restoreReminders } from '@/services/reminders';
import { reminderKeys, notificationPrefix } from '@/domain/reminders';

export function useReminders(ready:boolean) {
  const repo = useLog(s=>s.repository);
  const hasProfile = useLog(s=>!!s.profile);
  const notification = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!ready) return;
    const reconcile = () => {
      void restoreReminders(hasProfile ? repo : null).catch(() => {
        if (__DEV__) console.warn('No se pudo actualizar la programación de recordatorios.');
      });
    };
    reconcile();
    const listener = AppState.addEventListener('change',state=>{if (state === 'active') reconcile();});
    return () => listener.remove();
  },[repo,hasProfile,ready]);

  useEffect(() => {
    if (!ready || !notification) return;
    const request = notification.notification.request;
    const key = reminderKeys.find(k => k === request.content.data?.reminder ||
      request.identifier.startsWith(notificationPrefix + k + '.'));
    // A response may arrive before the Android activity and router are active.
    let frame: number | undefined;
    const open = () => {
      if (frame !== undefined) return;
      frame = requestAnimationFrame(() => {
        Notifications.clearLastNotificationResponse();
        if (!key || !hasProfile || !repo || !repo.reminderPlan().times[key].enabled) return;
        useLog.getState().openDate(null);
        if (key === 'week') router.replace({pathname:'/(tabs)/historial',params:{weekly:String(Date.now())}});
        else if (key === 'weight') router.navigate('/body/peso');
        else if (key === 'water' || key === 'close') router.replace('/(tabs)');
        else router.navigate({pathname:'/food/entrada',params:{meal:key}});
      });
    };
    if (AppState.currentState === 'active') open();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') open(); });
    return () => {
      listener.remove();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  },[notification,ready,repo,hasProfile]);
}
