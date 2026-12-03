package com.thats_the_sound_of_the_alarm.alarmmodule

import android.app.Activity
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextClock
import android.widget.TextView

/** Full-screen alarm, shown over the lock screen. */
class AlarmActivity : Activity() {
  private lateinit var labelView: TextView
  private val closeWhenStopped: () -> Unit = { finish() }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (!AlarmService.isRinging) {
      finish()
      return
    }
    AlarmService.onStopped = closeWhenStopped

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
          WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
      )
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

    setContentView(createView())
    showLabel(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    if (::labelView.isInitialized) showLabel(intent)
  }

  override fun onDestroy() {
    if (AlarmService.onStopped === closeWhenStopped) AlarmService.onStopped = null
    super.onDestroy()
  }

  private fun showLabel(intent: Intent) {
    labelView.text = intent.getStringExtra(AlarmScheduler.EXTRA_LABEL) ?: "Alarm"
  }

  private fun createView(): LinearLayout {
    val padding = dp(32)
    labelView = TextView(this).apply {
      textSize = 24f
      gravity = Gravity.CENTER
    }
    val clock = TextClock(this).apply {
      textSize = 72f
      gravity = Gravity.CENTER
    }
    return LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(padding, padding, padding, padding)
      addView(clock, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
      addView(labelView, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
      addView(
        button("Snooze ${AlarmScheduler.SNOOZE_MINUTES} min", AlarmService.ACTION_SNOOZE),
        buttonLayout(dp(64)),
      )
      addView(button("Stop", AlarmService.ACTION_STOP), buttonLayout(dp(24)))
    }
  }

  private fun button(text: String, action: String) = Button(this).apply {
    this.text = text
    textSize = 24f
    setOnClickListener {
      startService(Intent(this@AlarmActivity, AlarmService::class.java).setAction(action))
    }
  }

  private fun buttonLayout(marginTop: Int) =
    LinearLayout.LayoutParams(MATCH_PARENT, dp(88)).apply { topMargin = marginTop }

  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
}
