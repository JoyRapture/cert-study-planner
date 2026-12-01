package com.certprep.studio

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import java.time.LocalDate
import java.time.ZoneId
import java.util.Calendar

class AlarmReceiver : BroadcastReceiver() {

    companion object {
        const val CHANNEL_ID = "certprep_daily_alarm"
        const val EXTRA_SLOT = "slot"
        private const val REQ_0700 = 700
        private const val REQ_1900 = 1900

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val mgr = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "매일 학습 알람 (07:00 · 19:00)",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "매일 오전 7시 워밍업 및 오후 7시 집중 공부 알람"
                    enableVibration(true)
                }
                mgr.createNotificationChannel(channel)
            }
        }

        fun scheduleDailyAlarms(context: Context) {
            ensureChannel(context)
            val repo = CertRepository(context)
            if (repo.isAlarm0700()) scheduleSingle(context, 7, 0, REQ_0700, "07:00") else cancelSingle(context, REQ_0700)
            if (repo.isAlarm1900()) scheduleSingle(context, 19, 0, REQ_1900, "19:00") else cancelSingle(context, REQ_1900)
        }

        private fun scheduleSingle(context: Context, hour: Int, minute: Int, reqCode: Int, slot: String) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, AlarmReceiver::class.java).apply { putExtra(EXTRA_SLOT, slot) }
            val pi = PendingIntent.getBroadcast(
                context, reqCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val cal = Calendar.getInstance().apply {
                set(Calendar.HOUR_OF_DAY, hour)
                set(Calendar.MINUTE, minute)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
                if (timeInMillis <= System.currentTimeMillis()) {
                    add(Calendar.DAY_OF_YEAR, 1)
                }
            }
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.timeInMillis, pi)
        }

        private fun cancelSingle(context: Context, reqCode: Int) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, AlarmReceiver::class.java)
            val pi = PendingIntent.getBroadcast(
                context, reqCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            am.cancel(pi)
        }

        fun showNotificationNow(context: Context, slot: String, isTest: Boolean) {
            ensureChannel(context)
            val repo = CertRepository(context)
            val data = repo.loadLocal()
            val exam = data.exams.firstOrNull { it.id == data.activeExamId } ?: data.exams.first()
            val stats = computeStats(exam)
            val todayStr = LocalDate.now(ZoneId.of("Asia/Seoul")).toString()
            val todayPlan = exam.schedule.firstOrNull { it.date == todayStr }

            if (!isTest && repo.isSkipOffDays() && todayPlan?.isOffDay == true) {
                return
            }

            val isMorning = slot.startsWith("0")
            val title = "[${exam.badge} ${computeDDayLabel(exam.targetDateTime)}] " +
                if (isMorning) "☀️ 오전 7시 워밍업 알람" else "🌙 오후 7시 집중 공부 알람"

            val body = when {
                todayPlan != null && todayPlan.tasks.any { !it.done } -> {
                    val rem = todayPlan.tasks.filter { !it.done }
                    "남은 미션 ${rem.size}건 · 🔥 2중 오답 ${stats.doubleWrongCount}건\n• ${rem.first().text}"
                }
                else -> "진도율 ${stats.taskProgressPct}% · 🔥 2중 오답 ${stats.doubleWrongCount}건 · 이동 중 플래시카드·팟캐스트 복습!"
            }

            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val openPi = PendingIntent.getActivity(
                context, 100, openIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val notif = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_app_icon)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(openPi)
                .build()

            val mgr = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            mgr.notify(if (isMorning) REQ_0700 else REQ_1900, notif)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            scheduleDailyAlarms(context)
            return
        }
        val slot = intent.getStringExtra(EXTRA_SLOT) ?: "07:00"
        showNotificationNow(context, slot, isTest = false)
        // Re-schedule next day's alarm automatically
        scheduleDailyAlarms(context)
    }
}
