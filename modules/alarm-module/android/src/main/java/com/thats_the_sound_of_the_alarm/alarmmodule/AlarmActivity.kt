package com.thats_the_sound_of_the_alarm.alarmmodule

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.Space
import android.widget.TextClock
import android.widget.TextView
import androidx.core.content.res.ResourcesCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/** Full-screen alarm, shown over the lock screen. */
class AlarmActivity : Activity() {
  companion object {
    /** The red accent, same as the widget dot. */
    const val RED = 0xFFD71921.toInt()
  }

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
    @Suppress("DEPRECATION")
    window.statusBarColor = Color.BLACK
    @Suppress("DEPRECATION")
    window.navigationBarColor = Color.BLACK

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

  // Nothing style: black, white, one red accent and the dot-matrix font
  private fun createView(): LinearLayout {
    val dotFont = ResourcesCompat.getFont(this, R.font.doto)

    labelView = TextView(this).apply {
      textSize = 14f
      letterSpacing = 0.15f
      isAllCaps = true
      maxLines = 1
      ellipsize = TextUtils.TruncateAt.END
      setTextColor(0x99FFFFFF.toInt())
    }
    val header = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      addView(redDot(), LinearLayout.LayoutParams(dp(10), dp(10)).apply { marginEnd = dp(10) })
      addView(labelView, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT))
    }
    val clock = TextClock(this).apply {
      format12Hour = "h:mm"
      format24Hour = "HH:mm"
      typeface = dotFont
      textSize = 96f
      includeFontPadding = false
      setTextColor(Color.WHITE)
    }
    val date = TextClock(this).apply {
      format12Hour = "EEEE d MMMM"
      format24Hour = "EEEE d MMMM"
      textSize = 16f
      letterSpacing = 0.05f
      setTextColor(0x99FFFFFF.toInt())
    }
    val snooze = TextView(this).apply {
      text = "Snooze ${AlarmScheduler.SNOOZE_MINUTES} min"
      textSize = 20f
      gravity = Gravity.CENTER
      setTextColor(Color.BLACK)
      background = GradientDrawable().apply {
        cornerRadius = dp(40).toFloat()
        setColor(Color.WHITE)
      }
      isClickable = true
      isFocusable = true
      setOnClickListener { sendToService(AlarmService.ACTION_SNOOZE) }
    }
    val stop = SwipeToStopView(this) { sendToService(AlarmService.ACTION_STOP) }

    // Draw behind the system bars on every Android version, as Android 15
    // and newer always do, and keep the content clear of them
    WindowCompat.setDecorFitsSystemWindows(window, false)
    @Suppress("DEPRECATION")
    window.statusBarColor = Color.TRANSPARENT
    @Suppress("DEPRECATION")
    window.navigationBarColor = Color.TRANSPARENT

    return LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(Color.BLACK)
      ViewCompat.setOnApplyWindowInsetsListener(this) { view, insets ->
        val bars = insets.getInsets(
          WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout(),
        )
        view.setPadding(
          dp(28) + bars.left,
          dp(24) + bars.top,
          dp(28) + bars.right,
          dp(48) + bars.bottom,
        )
        insets
      }
      addView(Space(context), LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
      addView(header, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
      addView(clock, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(12) })
      addView(date, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(8) })
      addView(Space(context), LinearLayout.LayoutParams(MATCH_PARENT, 0, 2f))
      addView(snooze, LinearLayout.LayoutParams(MATCH_PARENT, dp(72)))
      addView(stop, LinearLayout.LayoutParams(MATCH_PARENT, dp(80)).apply { topMargin = dp(16) })
    }
  }

  private fun redDot() = View(this).apply {
    background = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(RED)
    }
  }

  private fun sendToService(action: String) {
    startService(Intent(this, AlarmService::class.java).setAction(action))
  }

  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
}
