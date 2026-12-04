package com.thats_the_sound_of_the_alarm.alarmmodule

import android.content.Context
import android.content.SharedPreferences
import android.os.UserManager

/**
 * SharedPreferences in device-protected storage, which Android can read before the phone
 * is unlocked. Without it, alarms cannot be scheduled after a reboot until the first unlock.
 */
object DeviceStorage {
  // Remembers which files are moved. A separate file, so it never holds a stale copy of them.
  private const val MARKER_FILE = "device_storage_migration"
  private val done = mutableSetOf<String>()

  @Synchronized
  fun prefs(context: Context, name: String): SharedPreferences {
    val deviceContext = context.createDeviceProtectedStorageContext()
    if (name !in done) migrate(context, deviceContext, name)
    // Opened only after the move: Android caches the first copy it reads
    return deviceContext.getSharedPreferences(name, Context.MODE_PRIVATE)
  }

  /** Move data saved by older versions, once. Only possible while the phone is unlocked. */
  private fun migrate(context: Context, deviceContext: Context, name: String) {
    val marker = deviceContext.getSharedPreferences(MARKER_FILE, Context.MODE_PRIVATE)
    if (!marker.getBoolean(name, false) && isUnlocked(context)) {
      if (deviceContext.moveSharedPreferencesFrom(context, name)) {
        marker.edit().putBoolean(name, true).commit()
      }
    }
    if (marker.getBoolean(name, false)) done += name
  }

  private fun isUnlocked(context: Context) =
    context.getSystemService(UserManager::class.java)?.isUserUnlocked ?: true
}
