import { Alert, PermissionsAndroid, Platform } from "react-native"

export type NotificationPermissionResult = "granted" | "denied" | "blocked"

export function needsNotificationPermission() {
  return Platform.OS === "android" && Platform.Version >= 33
}

export async function hasNotificationPermission() {
  if (!needsNotificationPermission()) return true

  return PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  )
}

export async function requestNotificationPermission(): Promise<NotificationPermissionResult> {
  if (await hasNotificationPermission()) return "granted"

  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  )

  switch (result) {
    case PermissionsAndroid.RESULTS.GRANTED:
      return "granted"
    case PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN:
      return "blocked"
    default:
      return "denied"
  }
}

export function confirmDownloadNotifications() {
  return new Promise<boolean>((resolve) => {
    Alert.alert(
      "Show download progress?",
      "Storyteller can show a notification with download progress, so you can follow downloads while the app is in the background.",
      [
        {
          text: "Not now",
          style: "cancel",
          onPress: () => {
            resolve(false)
          },
        },
        {
          text: "Continue",
          onPress: () => {
            resolve(true)
          },
        },
      ],
      {
        cancelable: true,
        onDismiss: () => {
          resolve(false)
        },
      },
    )
  })
}
