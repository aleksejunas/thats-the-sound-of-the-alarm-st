package com.thats_the_sound_of_the_alarm.alarmmodule

import java.util.Calendar
import java.util.TimeZone
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** When should the check-in gong sound next? Times are in Norway. */
class NextGongTest {
  private val oslo = TimeZone.getTimeZone("Europe/Oslo")

  private fun at(day: Int, hour: Int, minute: Int): Calendar =
    Calendar.getInstance(oslo).apply {
      clear()
      set(2026, 11, day, hour, minute)
    }

  // From 09:00 to 15:00, every 20 minutes
  private val spec = GongSpec(enabled = true, start = 9 * 60, end = 15 * 60, interval = 20)

  private fun next(spec: GongSpec, now: Calendar): String {
    val c = Calendar.getInstance(oslo).apply { timeInMillis = GongScheduler.nextGong(spec, now)!! }
    return "%02d %02d:%02d".format(
      c.get(Calendar.DAY_OF_MONTH), c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE),
    )
  }

  @Test fun beforeStartGivesFirstGong() = assertEquals("10 09:00", next(spec, at(10, 7, 30)))

  @Test fun betweenGongsGivesTheNextOne() = assertEquals("10 10:40", next(spec, at(10, 10, 21)))

  @Test fun exactlyOnAGongGivesTheOneAfter() = assertEquals("10 09:20", next(spec, at(10, 9, 0)))

  @Test fun endTimeIsIncluded() = assertEquals("10 15:00", next(spec, at(10, 14, 45)))

  @Test fun afterEndGivesTomorrow() = assertEquals("11 09:00", next(spec, at(10, 15, 0)))

  // 09:00 to 10:00 every 45 minutes: 09:00 and 09:45, never 10:30
  @Test fun intervalThatSkipsTheEnd() =
    assertEquals("11 09:00", next(spec.copy(end = 10 * 60, interval = 45), at(10, 9, 50)))

  @Test fun offGivesNull() = assertNull(GongScheduler.nextGong(spec.copy(enabled = false), at(10, 9, 0)))

  @Test fun startAfterEndIsInvalid() =
    assertNull(GongScheduler.nextGong(spec.copy(start = 16 * 60), at(10, 9, 0)))
}
