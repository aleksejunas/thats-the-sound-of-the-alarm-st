package com.thats_the_sound_of_the_alarm.alarmmodule

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.os.UserManager
import androidx.core.content.res.ResourcesCompat
import android.text.format.DateFormat
import android.util.Log
import android.widget.RemoteViews
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Home screen widget that shows the next alarm. */
class AlarmWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    update(context, manager, ids)
  }

  companion object {
    /** Redraw every widget. Called whenever the alarms change. */
    fun updateAll(context: Context) {
      // Widgets do not exist before the first unlock. BOOT_COMPLETED redraws them after it.
      if (context.getSystemService(UserManager::class.java)?.isUserUnlocked == false) return
      try {
        val manager = AppWidgetManager.getInstance(context) ?: return
        val ids = manager.getAppWidgetIds(ComponentName(context, AlarmWidget::class.java))
        if (ids.isNotEmpty()) update(context, manager, ids)
      } catch (e: Exception) {
        // A broken widget must never stop an alarm from being scheduled
        Log.e("AlarmWidget", "Could not update widget", e)
      }
    }

    private fun update(context: Context, manager: AppWidgetManager, ids: IntArray) {
      val views = RemoteViews(context.packageName, R.layout.alarm_widget)
      val next = AlarmScheduler.nextAlarm(context)
      // "--:--" when no alarm is on. The description is for screen readers
      val time = next?.let { DateFormat.getTimeFormat(context).format(Date(it.first)) } ?: "--:--"
      views.setImageViewBitmap(R.id.alarm_widget_time, dotMatrix(context, time))
      val day = next?.let {
        // The weekday is enough within a week. Further away, show the date
        val withinWeek = it.first - System.currentTimeMillis() < 6 * 24 * 60 * 60_000L
        val pattern = if (withinWeek) "EEE" else "d MMM"
        SimpleDateFormat(pattern, Locale.getDefault()).format(Date(it.first))
          .uppercase(Locale.getDefault())
      } ?: ""
      views.setTextViewText(R.id.alarm_widget_day, day)
      views.setContentDescription(
        R.id.alarm_widget_time,
        next?.let { "Next alarm ${it.second}, $time" } ?: "No alarm",
      )
      context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
        views.setOnClickPendingIntent(
          R.id.alarm_widget_root,
          PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE),
        )
      }
      manager.updateAppWidget(ids, views)
    }

    /** The text in the Doto dot-matrix font, white on transparent. */
    private fun dotMatrix(context: Context, text: String): Bitmap {
      val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = ResourcesCompat.getFont(context, R.font.doto)
        textSize = 96f // drawn large, the ImageView scales it down sharply
        color = Color.WHITE
      }
      // Crop to the dots themselves, so the time fills the ImageView height
      val bounds = Rect().also { paint.getTextBounds(text, 0, text.length, it) }
      val bitmap = Bitmap.createBitmap(
        bounds.width().coerceAtLeast(1),
        bounds.height().coerceAtLeast(1),
        Bitmap.Config.ALPHA_8,
      )
      Canvas(bitmap).drawText(text, -bounds.left.toFloat(), -bounds.top.toFloat(), paint)
      return bitmap
    }
  }
}
