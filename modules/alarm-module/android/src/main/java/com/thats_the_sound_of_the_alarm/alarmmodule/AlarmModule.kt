package com.thats_the_sound_of_the_alarm.alarmmodule

import android.content.Context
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
}

class AlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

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
      val specs = alarms.map { AlarmSpec(it.id, it.hour, it.minute, it.days, it.label) }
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

    Function("getFiredOneShots") {
      AlarmStore.firedOneShots(context).toList()
    }

    Function("clearFiredOneShots") { ids: List<String> ->
      AlarmStore.removeFiredOneShots(context, ids)
    }
  }
}
