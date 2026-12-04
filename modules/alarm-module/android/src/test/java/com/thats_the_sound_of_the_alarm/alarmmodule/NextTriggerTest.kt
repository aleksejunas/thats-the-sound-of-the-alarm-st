package com.thats_the_sound_of_the_alarm.alarmmodule

import java.util.Calendar
import java.util.TimeZone
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** When should an alarm ring next? Times are in Norway, where the clock changes twice a year. */
class NextTriggerTest {
  private val oslo = TimeZone.getTimeZone("Europe/Oslo")

  private fun at(year: Int, month: Int, day: Int, hour: Int, minute: Int): Calendar =
    Calendar.getInstance(oslo).apply {
      clear()
      set(year, month - 1, day, hour, minute)
    }

  private fun alarm(hour: Int, minute: Int, vararg days: Int) =
    AlarmSpec("id", hour, minute, days.toList(), "label")

  /** Formats the answer as "yyyy-mm-dd hh:mm weekday" in Norwegian time, easy to read in a failure. */
  private fun next(alarm: AlarmSpec, now: Calendar): String {
    val c = Calendar.getInstance(oslo).apply { timeInMillis = AlarmScheduler.nextTrigger(alarm, now)!! }
    val weekday = listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat")[c.get(Calendar.DAY_OF_WEEK) - 1]
    return "%04d-%02d-%02d %02d:%02d %s".format(
      c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH),
      c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE), weekday,
    )
  }

  // 4 December 2026 is a Friday
  private val fridayEvening = at(2026, 12, 4, 22, 51)

  @Test fun oneTimeLaterToday() =
    assertEquals("2026-12-04 23:30 Fri", next(alarm(23, 30), fridayEvening))

  @Test fun oneTimeEarlierRingsTomorrow() =
    assertEquals("2026-12-05 06:55 Sat", next(alarm(6, 55), fridayEvening))

  @Test fun oneTimeSameMinuteRingsTomorrow() =
    assertEquals("2026-12-05 22:51 Sat", next(alarm(22, 51), fridayEvening))

  @Test fun mondayOnlyFromFriday() =
    assertEquals("2026-12-07 06:55 Mon", next(alarm(6, 55, Calendar.MONDAY), fridayEvening))

  @Test fun fridayLaterTodayRingsToday() =
    assertEquals("2026-12-04 23:00 Fri", next(alarm(23, 0, Calendar.FRIDAY), fridayEvening))

  @Test fun fridayEarlierTodayRingsNextWeek() =
    assertEquals("2026-12-11 06:55 Fri", next(alarm(6, 55, Calendar.FRIDAY), fridayEvening))

  @Test fun weekdaysFromFridaySkipTheWeekend() {
    val weekdays = intArrayOf(Calendar.MONDAY, Calendar.TUESDAY, Calendar.WEDNESDAY, Calendar.THURSDAY, Calendar.FRIDAY)
    assertEquals("2026-12-07 06:55 Mon", next(alarm(6, 55, *weekdays), fridayEvening))
  }

  @Test fun weekendFromFriday() =
    assertEquals("2026-12-05 10:05 Sat", next(alarm(10, 5, Calendar.SATURDAY, Calendar.SUNDAY), fridayEvening))

  @Test fun everyDayJustBeforeMidnight() =
    assertEquals(
      "2026-12-05 00:00 Sat",
      next(alarm(0, 0, *IntArray(7) { it + 1 }), at(2026, 12, 4, 23, 59)),
    )

  @Test fun acrossNewYear() =
    assertEquals("2027-01-01 07:00 Fri", next(alarm(7, 0, Calendar.FRIDAY), at(2026, 12, 31, 8, 0)))

  @Test fun dateLaterThisMonth() =
    assertEquals(
      "2026-12-24 07:00 Thu",
      next(AlarmSpec("id", 7, 0, emptyList(), "label", "2026-12-24"), fridayEvening),
    )

  @Test fun dateLaterToday() =
    assertEquals(
      "2026-12-04 23:15 Fri",
      next(AlarmSpec("id", 23, 15, emptyList(), "label", "2026-12-04"), fridayEvening),
    )

  @Test fun dateThatHasPassedNeverRings() =
    assertNull(
      AlarmScheduler.nextTrigger(
        AlarmSpec("id", 7, 0, emptyList(), "label", "2026-12-04"),
        fridayEvening,
      ),
    )

  // Summer time starts 28 March 2027: 02:00 jumps to 03:00
  @Test fun morningAfterSummerTimeStarts() =
    assertEquals("2027-03-28 07:00 Sun", next(alarm(7, 0), at(2027, 3, 27, 22, 0)))

  // Summer time ends 25 October 2026: 03:00 goes back to 02:00
  @Test fun morningAfterWinterTimeStarts() =
    assertEquals("2026-10-25 07:00 Sun", next(alarm(7, 0, Calendar.SUNDAY), at(2026, 10, 24, 22, 0)))
}
