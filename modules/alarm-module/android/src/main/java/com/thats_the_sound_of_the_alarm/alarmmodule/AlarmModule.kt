package com.thats_the_sound_of_the_alarm.alarmmodule

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.app.NotificationManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.util.Log
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

private const val TAG = "AlarmModule"

// Shape of each alarm object sent from JS. Expo converts it for us
class AlarmRecord : Record {
  @Field val id: String = ""
  @Field val hour: Int = 0
  @Field val minute: Int = 0
  @Field val days: List<Int> = emptyList()
  @Field val label: String = "Alarm"
  @Field val date: String? = null // "yyyy-MM-dd": ring once on that day
}

// The check-in gong. Times are minutes after midnight
class GongRecord : Record {
  @Field val enabled: Boolean = false
  @Field val start: Int = 9 * 60
  @Field val end: Int = 15 * 60
  @Field val interval: Int = 20
}

class AlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  @SuppressLint("BatteryLife") // an alarm clock is one of the allowed uses
  private fun openBatteryRequest() {
    context.startActivity(
      Intent(
        Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
        Uri.parse("package:${context.packageName}"),
      ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    )
  }

  override fun definition() = ModuleDefinition {
    Name("AlarmModule")

    Events("onAlarmFired")

    OnCreate {
      AlarmService.onFired = { sendEvent("onAlarmFired") }
    }

    OnDestroy {
      AlarmService.onFired = null
    }

    // The full list of enabled alarms. Replaces whatever was scheduled before.
    Function("setAlarms") { alarms: List<AlarmRecord> ->
      val specs = alarms.map { AlarmSpec(it.id, it.hour, it.minute, it.days, it.label, it.date) }
      AlarmStore.save(context, specs)
      AlarmScheduler.scheduleAll(context)
      Log.d(TAG, "setAlarms: saved and scheduled ${specs.size} alarms")
    }

    Function("getRisingVolume") {
      AlarmStore.risingVolume(context)
    }

    Function("setRisingVolume") { enabled: Boolean ->
      AlarmStore.setRisingVolume(context, enabled)
    }

    Function("getVibration") {
      AlarmStore.vibration(context)
    }

    Function("setVibration") { enabled: Boolean ->
      AlarmStore.setVibration(context, enabled)
    }

    Function("isIgnoringBatteryOptimizations") {
      context.getSystemService(PowerManager::class.java)
        .isIgnoringBatteryOptimizations(context.packageName)
    }

    // Opens Android's own question. The user decides.
    Function("requestIgnoreBatteryOptimizations") {
      openBatteryRequest()
    }

    // Returns when the timer rings, in epoch millis
    Function("startTimer") { seconds: Double ->
      AlarmScheduler.startTimer(context, seconds.toLong()).toDouble()
    }

    Function("cancelTimer") {
      AlarmScheduler.cancelTimer(context)
    }

    // Epoch millis, or null when no timer runs
    Function("getTimerEnd") {
      AlarmStore.timerEnd(context)?.toDouble()
    }

    // The focus timer: its own countdown, so it never replaces the Timer tab's
    Function("startFocusTimer") { seconds: Double, label: String ->
      AlarmScheduler.startTimer(
        context,
        seconds.toLong(),
        AlarmScheduler.FOCUS_ID,
        label,
      ).toDouble()
    }

    Function("cancelFocusTimer") {
      AlarmScheduler.cancelTimer(context, AlarmScheduler.FOCUS_ID)
    }

    // { endAt, label }, or null when the focus timer does not run
    Function("getFocusTimer") {
      AlarmStore.timerEnd(context, AlarmScheduler.FOCUS_ID)?.let {
        mapOf(
          "endAt" to it.toDouble(),
          "label" to AlarmStore.timerLabel(context, AlarmScheduler.FOCUS_ID),
        )
      }
    }

    // Android 14+ can block full-screen alarms. Then only a small notification shows.
    Function("canUseFullScreenIntent") {
      Build.VERSION.SDK_INT < 34 ||
        context.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
    }

    Function("openFullScreenIntentSettings") {
      val action = if (Build.VERSION.SDK_INT >= 34) {
        Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT
      } else {
        Settings.ACTION_APP_NOTIFICATION_SETTINGS
      }
      context.startActivity(
        Intent(action, Uri.parse("package:${context.packageName}"))
          .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }

    // Saves the gong and plans it. Returns the next gong in epoch millis, or null
    Function("setGong") { gong: GongRecord ->
      val spec = GongSpec(gong.enabled, gong.start, gong.end, gong.interval)
      require(spec.isValid) { "Invalid gong: $spec" }
      GongStore.save(context, spec)
      GongScheduler.schedule(context)?.toDouble()
    }

    Function("getGong") {
      val spec = GongStore.load(context)
      mapOf(
        "enabled" to spec.enabled,
        "start" to spec.start,
        "end" to spec.end,
        "interval" to spec.interval,
        "next" to GongScheduler.nextGong(spec)?.toDouble(),
      )
    }

    Function("getFiredOneShots") {
      AlarmStore.firedOneShots(context).toList()
    }

    Function("clearFiredOneShots") { ids: List<String> ->
      AlarmStore.removeFiredOneShots(context, ids)
    }
  }
}
