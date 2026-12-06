import * as Notifications from "expo-notifications";
import { randomUUID } from "expo-crypto";
import { ActiveTimer } from "@/lib/cooking-session-store";

// Show the alert even while the app is in the foreground — otherwise a
// timer that finishes while you're mid-conversation with the assistant
// would fire silently.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function startTimer(
  label: string,
  durationSeconds: number,
): Promise<ActiveTimer> {
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) {
    const requested = await Notifications.requestPermissionsAsync();
    if (!requested.granted) {
      throw new Error("Notification permission is required for timers.");
    }
  }

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: "Timer done",
      body: `${label} timer is up!`,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: durationSeconds,
      repeats: false,
    },
  });

  return {
    id: randomUUID(),
    label,
    durationSeconds,
    startedAt: Date.now(),
    notificationId,
  };
}

export async function cancelTimer(timer: ActiveTimer): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(timer.notificationId);
}
