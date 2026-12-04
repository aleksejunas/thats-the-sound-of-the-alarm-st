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
      if (next == null) {
        views.setImageViewBitmap(R.id.alarm_widget_time, dotMatrix(context, "--:--"))
        views.setTextViewText(R.id.alarm_widget_day, "")
        views.setTextViewText(R.id.alarm_widget_label, "No alarm")
      } else {
        val (triggerAt, label) = next
        val date = Date(triggerAt)
        val time = DateFormat.getTimeFormat(context).format(date)
        views.setImageViewBitmap(R.id.alarm_widget_time, dotMatrix(context, time))
        views.setTextViewText(
          R.id.alarm_widget_day,
          SimpleDateFormat("EEE", Locale.getDefault()).format(date).uppercase(Locale.getDefault()),
        )
        views.setTextViewText(R.id.alarm_widget_label, label)
      }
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
      val metrics = paint.fontMetrics
      val width = paint.measureText(text).toInt().coerceAtLeast(1)
      val height = (metrics.descent - metrics.ascent).toInt().coerceAtLeast(1)
      return Bitmap.createBitmap(width, height, Bitmap.Config.ALPHA_8).also {
        Canvas(it).drawText(text, 0f, -metrics.ascent, paint)
      }
    }
  }
}
