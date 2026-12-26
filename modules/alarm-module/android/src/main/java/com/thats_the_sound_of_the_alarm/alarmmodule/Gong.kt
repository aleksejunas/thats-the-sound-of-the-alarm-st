package com.thats_the_sound_of_the_alarm.alarmmodule

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.util.Log
import java.util.Calendar
import java.util.Date

/**
 * The check-in gong: a short sound every [interval] minutes from [start] to
 * [end], every day. Times are minutes after midnight, and [start] <= [end].
 */
data class GongSpec(
  val enabled: Boolean,
  val start: Int,
  val end: Int,
  val interval: Int,
) {
  val isValid: Boolean
    get() = start in 0 until 24 * 60 && end in start until 24 * 60 && interval >= 1
}

object GongStore {
  private const val PREFS_NAME = "gong"
  private val DEFAULT = GongSpec(enabled = false, start = 9 * 60, end = 15 * 60, interval = 20)

  private fun prefs(context: Context) = DeviceStorage.prefs(context, PREFS_NAME)

  fun load(context: Context): GongSpec {
    val p = prefs(context)
    return GongSpec(
      p.getBoolean("enabled", DEFAULT.enabled),
      p.getInt("start", DEFAULT.start),
      p.getInt("end", DEFAULT.end),
      p.getInt("interval", DEFAULT.interval),
    )
  }

  // commit(), not apply(): the receiver may die right after
  fun save(context: Context, spec: GongSpec) {
    prefs(context).edit()
      .putBoolean("enabled", spec.enabled)
      .putInt("start", spec.start)
      .putInt("end", spec.end)
      .putInt("interval", spec.interval)
      .commit()
  }
}

object GongScheduler {
  private const val TAG = "GongScheduler"

  /**
   * The next gong after [now], in epoch millis, or null when the gong is off.
   * Gongs are at start, start + interval, ... up to and including end.
   */
  fun nextGong(spec: GongSpec, now: Calendar = Calendar.getInstance()): Long? {
    if (!spec.enabled || !spec.isValid) return null
    val day = now.clone() as Calendar
    // Today, then tomorrow: tomorrow's first gong is always in the future
    repeat(2) {
      var minute = spec.start
      while (minute <= spec.end) {
        val candidate = (day.clone() as Calendar).apply {
          set(Calendar.HOUR_OF_DAY, minute / 60)
          set(Calendar.MINUTE, minute % 60)
          set(Calendar.SECOND, 0)
          set(Calendar.MILLISECOND, 0)
        }
        if (candidate.after(now)) return candidate.timeInMillis
        minute += spec.interval
      }
      day.add(Calendar.DAY_OF_YEAR, 1)
    }
    return null
  }

  /** Cancel the planned gong and plan the next one. Returns when it sounds, or null. */
  @Synchronized
  fun schedule(context: Context): Long? {
    val alarmManager = context.getSystemService(AlarmManager::class.java)
    alarmManager.cancel(operation(context))
    val triggerAt = nextGong(GongStore.load(context)) ?: return null
    try {
      // Not setAlarmClock: the gong is no alarm, so no alarm icon in the status bar
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, operation(context))
      } else {
        alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, operation(context))
      }
      Log.d(TAG, "Next gong at ${Date(triggerAt)}")
    } catch (e: SecurityException) {
      Log.e(TAG, "Could not schedule the gong", e)
      return null
    }
    return triggerAt
  }

  private fun operation(context: Context): PendingIntent =
    PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, GongReceiver::class.java),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
}

class GongReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    // Plan the next one first, so one failed gong never stops the rest
    GongScheduler.schedule(context)
    if (isSilenced(context)) {
      Log.d("GongReceiver", "Phone is silenced, no gong")
      return
    }
    play(context, goAsync())
  }

  /** Silent mode, vibrate mode and Do Not Disturb all mean no gong. */
  private fun isSilenced(context: Context): Boolean {
    val audio = context.getSystemService(AudioManager::class.java)
    val notifications = context.getSystemService(NotificationManager::class.java)
    return audio.ringerMode != AudioManager.RINGER_MODE_NORMAL ||
      notifications.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL
  }

  // The gong is about 5 seconds, well inside the 10 seconds goAsync allows
  private fun play(context: Context, pending: PendingResult) {
    val player = MediaPlayer()
    try {
      // Notification volume: the user's own level for short sounds
      player.setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build(),
      )
      context.resources.openRawResourceFd(R.raw.gong).use {
        player.setDataSource(it.fileDescriptor, it.startOffset, it.length)
      }
      player.setOnCompletionListener {
        it.release()
        pending.finish()
      }
      player.setOnErrorListener { mp, _, _ ->
        mp.release()
        pending.finish()
        true
      }
      player.prepare()
      player.start()
    } catch (e: Exception) {
      Log.e("GongReceiver", "Could not play the gong", e)
      player.release()
      pending.finish()
    }
  }
}
