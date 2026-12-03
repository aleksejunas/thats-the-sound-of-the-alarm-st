package com.thats_the_sound_of_the_alarm.alarmmodule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.content.ContextCompat

class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getStringExtra(AlarmScheduler.EXTRA_ALARM_ID) ?: return
    val label = intent.getStringExtra(AlarmScheduler.EXTRA_LABEL) ?: "Alarm"
    Log.d("AlarmReceiver", "Alarm fired: $id '$label'")

    val service = Intent(context, AlarmService::class.java)
      .putExtra(AlarmScheduler.EXTRA_ALARM_ID, id)
      .putExtra(AlarmScheduler.EXTRA_LABEL, label)
    ContextCompat.startForegroundService(context, service)
  }
}
