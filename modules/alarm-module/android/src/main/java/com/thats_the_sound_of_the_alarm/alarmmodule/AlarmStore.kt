package com.thats_the_sound_of_the_alarm.alarmmodule

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** A snoozed alarm, waiting to ring again at [triggerAt] (epoch millis). */
data class Snooze(val label: String, val triggerAt: Long)

// Writes use commit(): they also happen in receivers, where the process may die right after.
object AlarmStore {
  private const val PREFS_NAME = "alarm_module"
  private const val KEY_ALARMS = "alarms"
  private const val KEY_FIRED = "fired_one_shots"
  private const val KEY_SNOOZE = "snooze"
  private const val KEY_RISING_VOLUME = "rising_volume"
  private const val KEY_VIBRATION = "vibration"
  private const val KEY_TIMER_END = "timer_end"

  private fun prefs(context: Context) = DeviceStorage.prefs(context, PREFS_NAME)

  fun save(context: Context, alarms: List<AlarmSpec>) {
    val json = JSONArray(alarms.map { it.toJson() })
    prefs(context).edit().putString(KEY_ALARMS, json.toString()).commit()
  }

  fun load(context: Context): List<AlarmSpec> {
    val raw = prefs(context).getString(KEY_ALARMS, null) ?: return emptyList()
    val array = JSONArray(raw)
    return List(array.length()) { i -> AlarmSpec.fromJson(array.getJSONObject(i)) }
  }

  /** One-time alarms that have rung, but that JS has not yet marked as disabled. */
  fun firedOneShots(context: Context): Set<String> =
    prefs(context).getStringSet(KEY_FIRED, emptySet())!!.toSet()

  fun addFiredOneShot(context: Context, id: String) {
    prefs(context).edit().putStringSet(KEY_FIRED, firedOneShots(context) + id).commit()
  }

  fun removeFiredOneShots(context: Context, ids: Collection<String>) {
    prefs(context).edit().putStringSet(KEY_FIRED, firedOneShots(context) - ids.toSet()).commit()
  }

  fun risingVolume(context: Context): Boolean =
    prefs(context).getBoolean(KEY_RISING_VOLUME, true)

  fun setRisingVolume(context: Context, enabled: Boolean) {
    prefs(context).edit().putBoolean(KEY_RISING_VOLUME, enabled).commit()
  }

  fun vibration(context: Context): Boolean =
    prefs(context).getBoolean(KEY_VIBRATION, true)

  fun setVibration(context: Context, enabled: Boolean) {
    prefs(context).edit().putBoolean(KEY_VIBRATION, enabled).commit()
  }

  /** When the countdown timer rings (epoch millis), or null when no timer runs. */
  fun timerEnd(context: Context): Long? =
    prefs(context).getLong(KEY_TIMER_END, 0L).takeIf { it > 0L }

  fun setTimerEnd(context: Context, endAt: Long?) {
    prefs(context).edit().putLong(KEY_TIMER_END, endAt ?: 0L).commit()
  }

  fun loadSnooze(context: Context): Snooze? {
    val raw = prefs(context).getString(KEY_SNOOZE, null) ?: return null
    val json = JSONObject(raw)
    return Snooze(json.getString("label"), json.getLong("triggerAt"))
  }

  fun saveSnooze(context: Context, snooze: Snooze?) {
    val raw = snooze?.let {
      JSONObject().put("label", it.label).put("triggerAt", it.triggerAt).toString()
    }
    prefs(context).edit().putString(KEY_SNOOZE, raw).commit()
  }
}
