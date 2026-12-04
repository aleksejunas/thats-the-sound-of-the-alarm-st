package com.thats_the_sound_of_the_alarm.alarmmodule

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.text.format.DateFormat
import android.util.Log
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import java.util.Date
import kotlin.math.pow

/** Rings (sound + vibration) until the user stops or snoozes. */
class AlarmService : Service() {
  companion object {
    private const val TAG = "AlarmService"
    private const val RINGING_CHANNEL = "alarm-ringing"
    private const val SNOOZE_CHANNEL = "alarm-snoozed"
    private const val MISSED_CHANNEL = "alarm-missed"
    private const val RINGING_NOTIFICATION = 4711
    private const val SNOOZE_NOTIFICATION = 4712
    private const val MISSED_NOTIFICATION = 4713

    // Stop by itself, so an alarm never rings for hours when nobody is home
    private const val AUTO_STOP_MILLIS = 15 * 60_000L

    private const val FADE_STEP_MILLIS = 250L

    // Alarm: practically silent (-70 dB), full after 5 minutes, vibration after 1 minute
    private val ALARM_FADE = Fade(5 * 60_000L, 0.0003f, 60_000L)

    // Timer: you are awake, so quiet (-40 dB) but quick, and vibration at once
    private val TIMER_FADE = Fade(30_000L, 0.01f, 0L)

    private const val VIBRATION_CYCLE_MILLIS = 1_600L
    private const val VIBRATION_PULSE_MILLIS = 800L

    private const val PREFIX = "com.thats_the_sound_of_the_alarm.alarmmodule"
    const val ACTION_STOP = "$PREFIX.STOP"
    const val ACTION_SNOOZE = "$PREFIX.SNOOZE"
    private const val ACTION_CANCEL_SNOOZE = "$PREFIX.CANCEL_SNOOZE"
    private const val ACTION_REPOST = "$PREFIX.REPOST"

    // Same process, main thread only
    var isRinging = false
      private set

    /** Set by AlarmActivity, so it closes when the alarm is stopped from the notification. */
    var onStopped: (() -> Unit)? = null

    /** Set by AlarmModule, so JS hears about alarms that ring while the app is open. */
    @Volatile
    var onFired: (() -> Unit)? = null
  }

  private val handler = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  private var vibrator: Vibrator? = null
  private var label = "Alarm"

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_STOP -> stopAlarm()
      ACTION_SNOOZE -> {
        if (isRinging) showSnoozed(AlarmScheduler.snooze(this, label))
        stopAlarm()
      }
      ACTION_CANCEL_SNOOZE -> {
        AlarmScheduler.cancelSnooze(this)
        notificationManager().cancel(SNOOZE_NOTIFICATION)
        if (!isRinging) stopSelf()
      }
      ACTION_REPOST -> {
        // The notification was swiped away while ringing: put it back so Stop is reachable
        if (isRinging) {
          notificationManager().notify(RINGING_NOTIFICATION, ringingNotification())
        } else {
          stopSelf()
        }
      }
      else -> {
        ring(intent)
        // Start ringing again if Android kills the process
        return START_REDELIVER_INTENT
      }
    }
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    releasePlayers()
    super.onDestroy()
  }

  private fun ring(intent: Intent?) {
    label = intent?.getStringExtra(AlarmScheduler.EXTRA_LABEL) ?: "Alarm"
    isRinging = true

    createChannels()
    ServiceCompat.startForeground(
      this,
      RINGING_NOTIFICATION,
      ringingNotification(),
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
      } else {
        0
      },
    )
    val id = intent?.getStringExtra(AlarmScheduler.EXTRA_ALARM_ID)
    // A timer is a reminder you are awake for: full volume at once
    val fade = when {
      id in AlarmScheduler.TIMER_IDS -> TIMER_FADE
      AlarmStore.risingVolume(this) -> ALARM_FADE
      else -> null // full volume at once
    }
    startSound(fade)
    startVibration(fade)
    handler.postDelayed(::autoStop, AUTO_STOP_MILLIS)
    openAlarmScreen()

    if (id == null) return
    if (id == AlarmScheduler.SNOOZE_ID) notificationManager().cancel(SNOOZE_NOTIFICATION)
    AlarmScheduler.onAlarmFired(this, id)
    onFired?.invoke()
  }

  private fun startSound(fade: Fade?) {
    if (player != null) return
    player = createPlayer(fade) { player ->
      resources.openRawResourceFd(R.raw.morning_birds).use {
        player.setDataSource(it.fileDescriptor, it.startOffset, it.length)
      }
    } ?: createPlayer(fade) { player ->
      // Never stay silent: fall back to the phone's own alarm sound
      player.setDataSource(this, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM))
    }
    if (fade != null) fadeIn(fade, SystemClock.elapsedRealtime())
  }

  private fun fadeIn(fade: Fade, startedAt: Long) {
    val elapsed = SystemClock.elapsedRealtime() - startedAt
    val progress = (elapsed.toFloat() / fade.millis).coerceAtMost(1f)
    // Exponential = the same number of dB every second, which sounds like an even rise
    val volume = fade.startVolume.pow(1 - progress)
    player?.setVolume(volume, volume)
    if (volume < 1f) handler.postDelayed({ fadeIn(fade, startedAt) }, FADE_STEP_MILLIS)
  }

  private fun createPlayer(fade: Fade?, setSource: (MediaPlayer) -> Unit): MediaPlayer? {
    val player = MediaPlayer()
    return try {
      // USAGE_ALARM = alarm volume, so it is heard in vibrate mode and Do Not Disturb
      player.setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build(),
      )
      setSource(player)
      player.isLooping = true
      player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK)
      player.prepare()
      fade?.let { player.setVolume(it.startVolume, it.startVolume) }
      player.start()
      player
    } catch (e: Exception) {
      Log.e(TAG, "Could not play alarm sound", e)
      player.release()
      null
    }
  }

  @Suppress("DEPRECATION")
  private fun startVibration(fade: Fade?) {
    if (vibrator != null) return
    // Vibration may be switched off, but never when there is no sound to wake you
    if (!AlarmStore.vibration(this) && player != null) return
    val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      getSystemService(VibratorManager::class.java).defaultVibrator
    } else {
      getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
    this.vibrator = vibrator

    // Without sound there is nothing gentle to wait for: vibrate at once
    if (player != null && fade != null) {
      val startAt = SystemClock.elapsedRealtime() + fade.vibrationDelayMillis
      handler.postDelayed({ risingVibration(fade, startAt) }, fade.vibrationDelayMillis)
    } else {
      steadyVibration()
    }
  }

  /** Short, weak pulses that reach full strength together with the sound. */
  @Suppress("DEPRECATION")
  private fun risingVibration(fade: Fade, startedAt: Long) {
    val elapsed = SystemClock.elapsedRealtime() - startedAt
    val progress = elapsed.toFloat() / (fade.millis - fade.vibrationDelayMillis)
    if (progress >= 1f) {
      steadyVibration()
      return
    }
    val millis = (100 + (VIBRATION_PULSE_MILLIS - 100) * progress).toLong()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val amplitude = (40 + (255 - 40) * progress).toInt()
      vibrator?.vibrate(VibrationEffect.createOneShot(millis, amplitude), alarmAttributes())
    } else {
      vibrator?.vibrate(millis, alarmAttributes())
    }
    handler.postDelayed({ risingVibration(fade, startedAt) }, VIBRATION_CYCLE_MILLIS)
  }

  @Suppress("DEPRECATION")
  private fun steadyVibration() {
    val pattern =
      longArrayOf(0, VIBRATION_PULSE_MILLIS, VIBRATION_CYCLE_MILLIS - VIBRATION_PULSE_MILLIS)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      vibrator?.vibrate(VibrationEffect.createWaveform(pattern, 0), alarmAttributes())
    } else {
      vibrator?.vibrate(pattern, 0, alarmAttributes())
    }
  }

  private fun alarmAttributes() =
    AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()

  private fun stopAlarm() {
    releasePlayers()
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  /**
   * With the screen on, Android shows a small notification instead of the full-screen alarm,
   * and after a reboot the PIN pad hides it. Try to open the alarm screen directly as well.
   * Android may refuse; then the notification is still there.
   */
  private fun openAlarmScreen() {
    try {
      startActivity(alarmScreenIntent())
    } catch (e: Exception) {
      Log.w(TAG, "Could not open the alarm screen directly", e)
    }
  }

  private fun alarmScreenIntent() =
    Intent(this, AlarmActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      .putExtra(AlarmScheduler.EXTRA_LABEL, label)

  private fun autoStop() {
    if (!isRinging) return
    val time = DateFormat.getTimeFormat(this).format(Date())
    val notification = NotificationCompat.Builder(this, MISSED_CHANNEL)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(label)
      .setContentText("Missed: stopped by itself at $time")
      .setContentIntent(
        packageManager.getLaunchIntentForPackage(packageName)?.let {
          PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE)
        },
      )
      .setAutoCancel(true)
      .build()
    notificationManager().notify(MISSED_NOTIFICATION, notification)
    stopAlarm()
  }

  private fun releasePlayers() {
    handler.removeCallbacksAndMessages(null)
    player?.release()
    player = null
    vibrator?.cancel()
    vibrator = null
    isRinging = false
    onStopped?.invoke()
  }

  private fun notificationManager() = getSystemService(NotificationManager::class.java)

  private fun createChannels() {
    val ringing =
      NotificationChannelCompat.Builder(RINGING_CHANNEL, NotificationManagerCompat.IMPORTANCE_HIGH)
        .setName("Alarm ringing")
        .setSound(null, null) // the sound comes from MediaPlayer
        .setVibrationEnabled(false) // see startVibration()
        .build()
    val snoozed =
      NotificationChannelCompat.Builder(SNOOZE_CHANNEL, NotificationManagerCompat.IMPORTANCE_LOW)
        .setName("Snoozed alarm")
        .build()
    val missed =
      NotificationChannelCompat.Builder(MISSED_CHANNEL, NotificationManagerCompat.IMPORTANCE_DEFAULT)
        .setName("Missed alarm")
        .build()
    NotificationManagerCompat.from(this)
      .createNotificationChannelsCompat(listOf(ringing, snoozed, missed))
  }

  private fun ringingNotification(): Notification {
    val alarmScreen = PendingIntent.getActivity(
      this,
      0,
      alarmScreenIntent(),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    return NotificationCompat.Builder(this, RINGING_CHANNEL)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(label)
      .setContentText("Alarm")
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .setOngoing(true)
      .setContentIntent(alarmScreen)
      .setFullScreenIntent(alarmScreen, true)
      .addAction(0, "Stop", serviceIntent(ACTION_STOP))
      .addAction(0, "Snooze", serviceIntent(ACTION_SNOOZE))
      .setDeleteIntent(serviceIntent(ACTION_REPOST))
      .build()
  }

  private fun showSnoozed(triggerAt: Long) {
    val time = DateFormat.getTimeFormat(this).format(Date(triggerAt))
    val notification = NotificationCompat.Builder(this, SNOOZE_CHANNEL)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(label)
      .setContentText("Snoozed until $time")
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .addAction(0, "Cancel", serviceIntent(ACTION_CANCEL_SNOOZE))
      .build()
    notificationManager().notify(SNOOZE_NOTIFICATION, notification)
  }

  private fun serviceIntent(action: String): PendingIntent =
    PendingIntent.getService(
      this,
      0,
      Intent(this, AlarmService::class.java).setAction(action),
      PendingIntent.FLAG_IMMUTABLE,
    )
}

/** How the sound rises: from [startVolume] to full over [millis]. Vibration joins after a delay. */
private class Fade(val millis: Long, val startVolume: Float, val vibrationDelayMillis: Long)
