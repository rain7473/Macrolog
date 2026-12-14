import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { defaultPlan, reminders, scheduleChanges, scheduleFor, type ReminderPlan } from '@/domain/reminders';
import type { Repository } from '@/database/repository';

const channelId = 'daily-reminders';
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true,
  }),
});

export async function notificationAccess(prompt = false) {
  if (Platform.OS === 'android' && prompt) {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Recordatorios', importance: Notifications.AndroidImportance.DEFAULT,
      enableVibrate: false, sound: 'default',
    });
  }
  let status = await Notifications.getPermissionsAsync();
  if (prompt && !status.granted && status.canAskAgain) {
    status = await Notifications.requestPermissionsAsync({ios:{allowAlert:true,allowSound:true,allowBadge:false}});
  }
  if (!status.granted) return status.canAskAgain ? 'pending' : 'blocked';
  if (Platform.OS === 'android') {
    const channel = await Notifications.getNotificationChannelAsync(channelId);
    if (channel?.importance === Notifications.AndroidImportance.NONE) return 'blocked';
  }
  return 'granted';
}

async function applySchedule(plan: ReminderPlan) {
  const jobs = await Notifications.getAllScheduledNotificationsAsync();
  const {cancel,add} = scheduleChanges(plan, jobs.map(job=>job.identifier));
  for (const id of cancel) await Notifications.cancelScheduledNotificationAsync(id);
  for (const {identifier,key,hour,minute,weekday} of add) {
    const {title,body} = reminders[key];
    await Notifications.scheduleNotificationAsync({
      identifier, content:{title,body,data:{reminder:key},sound:'default'},
      trigger: weekday
        ? {type:Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday, hour, minute, channelId}
        : {type:Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId},
    });
  }
}

// Serialize native writes across saves, permission prompts and account switches.
let pending:Promise<void> = Promise.resolve();
function enqueue(job:()=>Promise<void>) {
  const task = pending.then(job);
  pending = task.catch(()=>undefined);
  return task;
}

export function restoreReminders(repo:Repository | null) {
  return enqueue(async () => {
    const plan = repo?.profile() ? repo.reminderPlan() : defaultPlan();
    const allowed = !scheduleFor(plan).length || await notificationAccess() === 'granted';
    await applySchedule(allowed ? plan : defaultPlan());
  });
}

export class PermissionRequired extends Error {}

export function saveReminders(repo:Repository, next:ReminderPlan) {
  return enqueue(async () => {
    const previous = repo.reminderPlan();
    if (scheduleFor(next).length && await notificationAccess(true) !== 'granted') throw new PermissionRequired();
    try {
      await applySchedule(next);
      repo.setReminderPlan(next);
    } catch (error) {
      await applySchedule(previous);
      throw error;
    }
  });
}

export async function testReminder(plan: ReminderPlan) {
  if (await notificationAccess(true) !== 'granted') throw new PermissionRequired();
  const key = scheduleFor(plan)[0]?.key;
  await Notifications.scheduleNotificationAsync({
    content: key
      ? {title:'Prueba · ' + reminders[key].title, body:reminders[key].body, data:{reminder:key}, sound:'default'}
      : {title:'MacroLog',body:'Los recordatorios están listos en este dispositivo.',sound:'default'},
    trigger: Platform.OS === 'android' ? {channelId} : null,
  });
}
