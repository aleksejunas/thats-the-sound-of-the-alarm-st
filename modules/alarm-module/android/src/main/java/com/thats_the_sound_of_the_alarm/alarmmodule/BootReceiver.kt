package com.thats_the_sound_of_the_alarm.alarmmodule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

/** Android forgets alarms on reboot, and clock changes move them, so schedule everything again. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    Log.d("BootReceiver", "Rescheduling after ${intent.action}")
    AlarmScheduler.scheduleAll(context)
  }
}
