package com.thats_the_sound_of_the_alarm.alarmmodule

import android.content.Context
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.widget.FrameLayout
import android.widget.TextView
import androidx.core.view.ViewCompat

/**
 * Drag the red knob to the right end to stop the alarm. A tap does nothing,
 * so a sleepy hand cannot stop the alarm by mistake.
 */
class SwipeToStopView(context: Context, private val onStop: () -> Unit) : FrameLayout(context) {
  private val knobSize = dp(64)
  private var downX = 0f
  private var startOffset = 0f
  private var dragging = false
  private var stopped = false

  private val hint = TextView(context).apply {
    text = "Slide to stop"
    textSize = 16f
    letterSpacing = 0.1f
    gravity = Gravity.CENTER
    setTextColor(0x99FFFFFF.toInt())
  }

  private val knob = TextView(context).apply {
    text = "→"
    textSize = 24f
    gravity = Gravity.CENTER
    setTextColor(0xFFFFFFFF.toInt())
    background = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(AlarmActivity.RED)
    }
  }

  init {
    val inset = dp(8)
    setPadding(inset, inset, inset, inset)
    background = GradientDrawable().apply {
      cornerRadius = dp(40).toFloat()
      setColor(0xFF1F1F1F.toInt())
    }
    addView(hint, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    addView(knob, LayoutParams(knobSize, knobSize, Gravity.CENTER_VERTICAL or Gravity.START))
    // Screen readers cannot drag: give them a plain "Stop alarm" action instead
    contentDescription = "Slide to stop the alarm"
    ViewCompat.addAccessibilityAction(this, "Stop alarm") { _, _ ->
      stop()
      true
    }
  }

  private fun maxTravel() = (width - paddingLeft - paddingRight - knobSize).toFloat()

  override fun onTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        // Only a touch on (or just around) the knob starts a drag
        val knobLeft = paddingLeft + knob.translationX
        if (event.x < knobLeft - dp(16) || event.x > knobLeft + knobSize + dp(16)) return false
        dragging = true
        downX = event.x
        startOffset = knob.translationX
        parent.requestDisallowInterceptTouchEvent(true)
      }
      MotionEvent.ACTION_MOVE -> if (dragging) {
        val offset = (startOffset + event.x - downX).coerceIn(0f, maxTravel())
        knob.translationX = offset
        hint.alpha = 1f - offset / maxTravel()
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> if (dragging) {
        dragging = false
        val reachedEnd = knob.translationX > maxTravel() * 0.85f
        if (event.actionMasked == MotionEvent.ACTION_UP && reachedEnd) {
          knob.translationX = maxTravel()
          stop()
        } else {
          knob.animate().translationX(0f).setDuration(200).start()
          hint.animate().alpha(1f).setDuration(200).start()
        }
      }
    }
    return true
  }

  private fun stop() {
    if (stopped) return
    stopped = true
    performHapticFeedback(HapticFeedbackConstants.CONFIRM)
    onStop()
  }

  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
}
