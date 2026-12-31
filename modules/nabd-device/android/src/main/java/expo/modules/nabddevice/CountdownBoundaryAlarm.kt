package expo.modules.nabddevice

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri

private const val COUNTDOWN_BOUNDARY_ACTION = "expo.modules.nabddevice.COUNTDOWN_BOUNDARY"
private const val COUNTDOWN_BOUNDARY_URI = "nabd-countdown://boundary"
private const val COUNTDOWN_BOUNDARY_REQUEST_CODE = 1

internal object CountdownBoundaryAlarm {
  @Suppress("MissingPermission")
  fun schedule(context: Context, triggerAtMs: Long) {
    val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val intent = pendingIntent(context)
    // The colour matters only while the phone is awake, so this alarm does not wake it.
    if (PrayerAlarmScheduler.exactAlarmsAllowed(context)) {
      try {
        manager.setExact(AlarmManager.RTC, triggerAtMs, intent)
      } catch (_: SecurityException) {
        manager.set(AlarmManager.RTC, triggerAtMs, intent)
      }
    } else {
      manager.set(AlarmManager.RTC, triggerAtMs, intent)
    }
  }

  fun cancel(context: Context) {
    val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val intent = pendingIntent(context)
    manager.cancel(intent)
    intent.cancel()
  }

  private fun pendingIntent(context: Context): PendingIntent {
    val intent = Intent(context, CountdownBoundaryReceiver::class.java).apply {
      action = COUNTDOWN_BOUNDARY_ACTION
      data = Uri.parse(COUNTDOWN_BOUNDARY_URI)
    }
    return PendingIntent.getBroadcast(
      context,
      COUNTDOWN_BOUNDARY_REQUEST_CODE,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }
}

class CountdownBoundaryReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    if (intent?.action != COUNTDOWN_BOUNDARY_ACTION) return
    CountdownNotificationService.refresh(context)
  }
}
