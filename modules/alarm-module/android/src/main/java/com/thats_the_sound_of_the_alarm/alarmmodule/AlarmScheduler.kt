package com.thats_the_sound_of_the_alarm.alarmmodule

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import java.util.Calendar
import java.util.Date

object AlarmScheduler {
  private const val TAG = "AlarmScheduler"
  const val EXTRA_ALARM_ID = "alarm_id"
  const val EXTRA_LABEL = "label"
  const val SNOOZE_ID = "snooze"
  const val TIMER_ID = "timer"
  const val FOCUS_ID = "focus"

  /** Countdown timers: the Timer tab and the focus timer. They never repeat. */
  val TIMER_IDS = listOf(TIMER_ID, FOCUS_ID)
  const val SNOOZE_MINUTES = 9

  private const val PREFS_NAME = "alarm_scheduler"
  private const val KEY_SCHEDULED_IDS = "scheduled_ids"

  /** Cancel everything we scheduled before, then schedule every alarm in AlarmStore. */
  @Synchronized
  fun scheduleAll(context: Context) {
    val alarmManager = context.getSystemService(AlarmManager::class.java)
    val prefs = DeviceStorage.prefs(context, PREFS_NAME)

    val previousIds = prefs.getStringSet(KEY_SCHEDULED_IDS, emptySet())!!
    previousIds.forEach { id -> alarmManager.cancel(operation(context, id, "")) }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
      Log.e(TAG, "Exact alarms not permitted - alarms will not ring")
    }

    val alarms = AlarmStore.load(context)
    // Remember the ids first, so a crash halfway never leaves alarms we cannot cancel
    prefs.edit().putStringSet(KEY_SCHEDULED_IDS, alarms.map { it.id }.toSet()).commit()
    alarms.forEach { alarm ->
      val triggerAt = nextTrigger(alarm)
      if (triggerAt != null) {
        schedule(context, alarm.id, alarm.label, triggerAt)
      } else {
        // A dated alarm whose time has passed, for example while the phone was off:
        // it will never ring, so JS switches it off like a one-time alarm that rang
        AlarmStore.addFiredOneShot(context, alarm.id)
      }
    }

    AlarmStore.loadSnooze(context)?.let { snooze ->
      if (snooze.triggerAt > System.currentTimeMillis()) {
        schedule(context, SNOOZE_ID, snooze.label, snooze.triggerAt)
      } else {
        AlarmStore.saveSnooze(context, null)
      }
    }

    for (id in TIMER_IDS) {
      val endAt = AlarmStore.timerEnd(context, id) ?: continue
      if (endAt > System.currentTimeMillis()) {
        schedule(context, id, AlarmStore.timerLabel(context, id), endAt)
      } else {
        AlarmStore.setTimerEnd(context, null, id)
      }
    }

    GongScheduler.schedule(context)
    AlarmWidget.updateAll(context)
  }

  /** The next alarm or snooze to ring (epoch millis and label), or null. The timer is not an alarm. */
  fun nextAlarm(context: Context): Pair<Long, String>? {
    val alarms = AlarmStore.load(context).mapNotNull { alarm ->
      nextTrigger(alarm)?.let { it to alarm.label }
    }
    val snooze = AlarmStore.loadSnooze(context)
      ?.takeIf { it.triggerAt > System.currentTimeMillis() }
      ?.let { it.triggerAt to it.label }
    return (alarms + listOfNotNull(snooze)).minByOrNull { it.first }
  }

  /** Called when an alarm rings: one-time alarms are removed, recurring ones get their next time. */
  @Synchronized
  fun onAlarmFired(context: Context, id: String) {
    if (id == SNOOZE_ID) {
      AlarmStore.saveSnooze(context, null)
      AlarmWidget.updateAll(context)
      return
    }
    if (id in TIMER_IDS) {
      AlarmStore.setTimerEnd(context, null, id)
      return
    }
    val (fired, remaining) = AlarmStore.load(context).partition { it.id == id && it.days.isEmpty() }
    if (fired.isNotEmpty()) {
      AlarmStore.addFiredOneShot(context, id)
      AlarmStore.save(context, remaining)
    }
    scheduleAll(context)
  }

  /** Ring again in [SNOOZE_MINUTES] minutes. Returns the time it will ring. */
  @Synchronized
  fun snooze(context: Context, label: String): Long {
    val triggerAt = System.currentTimeMillis() + SNOOZE_MINUTES * 60_000L
    AlarmStore.saveSnooze(context, Snooze(label, triggerAt))
    schedule(context, SNOOZE_ID, label, triggerAt)
    AlarmWidget.updateAll(context)
    return triggerAt
  }

  @Synchronized
  fun cancelSnooze(context: Context) {
    AlarmStore.saveSnooze(context, null)
    context.getSystemService(AlarmManager::class.java).cancel(operation(context, SNOOZE_ID, ""))
    AlarmWidget.updateAll(context)
  }

  /** Ring [label] in [seconds]. Replaces the same timer if it runs. Returns when it rings. */
  @Synchronized
  fun startTimer(
    context: Context,
    seconds: Long,
    id: String = TIMER_ID,
    label: String = "Timer",
  ): Long {
    val endAt = System.currentTimeMillis() + seconds * 1000L
    AlarmStore.setTimerEnd(context, endAt, id, label)
    schedule(context, id, label, endAt)
    return endAt
  }

  @Synchronized
  fun cancelTimer(context: Context, id: String = TIMER_ID) {
    AlarmStore.setTimerEnd(context, null, id)
    context.getSystemService(AlarmManager::class.java).cancel(operation(context, id, ""))
  }

  /**
   * Next time this alarm should ring, in epoch millis.
   * Null for a dated alarm whose time has passed: it will never ring again.
   */
  fun nextTrigger(alarm: AlarmSpec, now: Calendar = Calendar.getInstance()): Long? {
    val candidate = (now.clone() as Calendar).apply {
      set(Calendar.HOUR_OF_DAY, alarm.hour)
      set(Calendar.MINUTE, alarm.minute)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }

    if (alarm.date != null) {
      val (year, month, day) = alarm.date.split("-").map { it.toInt() }
      candidate.set(year, month - 1, day)
      return candidate.timeInMillis.takeIf { candidate.after(now) }
    }

    if (alarm.days.isEmpty()) {
      if (!candidate.after(now)) candidate.add(Calendar.DAY_OF_YEAR, 1)
      return candidate.timeInMillis
    }

    // Check today and the next 7 days for a matching weekday that is still in the future
    repeat(8) {
      if (candidate.get(Calendar.DAY_OF_WEEK) in alarm.days && candidate.after(now)) {
        return candidate.timeInMillis
      }
      candidate.add(Calendar.DAY_OF_YEAR, 1)
    }
    error("No valid weekday in ${alarm.days}")
  }

  private fun schedule(context: Context, id: String, label: String, triggerAt: Long) {
    val info = AlarmManager.AlarmClockInfo(triggerAt, showAppIntent(context))
    try {
      context.getSystemService(AlarmManager::class.java)
        .setAlarmClock(info, operation(context, id, label))
      Log.d(TAG, "Scheduled $id '$label' at ${Date(triggerAt)}")
    } catch (e: SecurityException) {
      Log.e(TAG, "Could not schedule $id", e)
    }
  }

  // The data URI makes each id a separate PendingIntent. Extras do not count as identity,
  // so the same id gives the same PendingIntent for both scheduling and cancelling.
  private fun operation(context: Context, id: String, label: String): PendingIntent {
    val intent = Intent(context, AlarmReceiver::class.java)
      .setData(Uri.fromParts("alarm", id, null))
      .putExtra(EXTRA_ALARM_ID, id)
      .putExtra(EXTRA_LABEL, label)
    return PendingIntent.getBroadcast(
      context,
      0,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun showAppIntent(context: Context): PendingIntent? =
    context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE)
    }
}
