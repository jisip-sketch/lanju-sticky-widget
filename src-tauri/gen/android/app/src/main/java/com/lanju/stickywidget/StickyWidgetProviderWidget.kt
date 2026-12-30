package com.lanju.stickywidget

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews

// Home-screen widget that shows the latest saved note and its bookmark link.
class StickyWidgetProviderWidget : AppWidgetProvider() {

    companion object {
        const val PREFS_NAME = "lanju_widget"
        const val KEY_NOTE = "noteText"
        const val KEY_URL = "url"
        const val EMPTY_TEXT = "No note saved yet"
        private const val CHANNEL_ID = "sticky_note"
        private const val NOTIFICATION_ID = 1001

        fun saveNote(context: Context, noteText: String, url: String) {
            saveNoteWithoutNotify(context, noteText, url)
            showLockScreenNote(context, noteText, url)
        }

        fun saveNoteWithoutNotify(context: Context, noteText: String, url: String) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_NOTE, noteText)
                .putString(KEY_URL, url)
                .apply()
            updateAll(context)
        }

        // Opens the bookmark link when one is saved, otherwise opens the app.
        private fun openIntent(context: Context, url: String, newTask: Boolean): Intent {
            val intent = if (url.isNotEmpty()) {
                Intent(Intent.ACTION_VIEW, Uri.parse(url))
            } else {
                Intent(context, MainActivity::class.java)
            }
            if (newTask) {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            return intent
        }

        // Shows the note as a public notification so it is visible on the lock screen.
        fun showLockScreenNote(context: Context, noteText: String, url: String) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "Sticky note on lock screen",
                    NotificationManager.IMPORTANCE_DEFAULT
                )
                channel.description = "Shows your saved note on the lock screen."
                channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                channel.setSound(null, null)
                channel.enableVibration(false)
                channel.setShowBadge(false)
                manager.createNotificationChannel(channel)
            }
            val openApp = PendingIntent.getActivity(
                context,
                0,
                openIntent(context, url, false),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Notification.Builder(context, CHANNEL_ID)
            } else {
                @Suppress("DEPRECATION")
                Notification.Builder(context)
            }
            val bigText = if (url.isNotEmpty()) "$noteText\n$url" else noteText
            val notification = builder
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("Sticky Widget")
                .setContentText(noteText)
                .setSubText("Shown on lock screen")
                .setStyle(Notification.BigTextStyle().bigText(bigText))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setContentIntent(openApp)
                .setAutoCancel(true)
                .build()
            try {
                manager.notify(NOTIFICATION_ID, notification)
            } catch (e: SecurityException) {
                // Notification permission was not granted yet.
            }
        }

        fun updateAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(
                ComponentName(context, StickyWidgetProviderWidget::class.java)
            )
            for (id in ids) {
                updateWidget(context, manager, id, null)
            }
        }

        private fun updateWidget(
            context: Context,
            manager: AppWidgetManager,
            widgetId: Int,
            options: Bundle?
        ) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val note = prefs.getString(KEY_NOTE, EMPTY_TEXT) ?: EMPTY_TEXT
            val url = prefs.getString(KEY_URL, "") ?: ""
            val views = RemoteViews(context.packageName, R.layout.sticky_widget)
            views.setTextViewText(R.id.widget_note, note)

            // Smaller text when the widget is resized down.
            // In portrait the current size is (MIN_WIDTH, MAX_HEIGHT).
            // In landscape the current size is (MAX_WIDTH, MIN_HEIGHT).
            val opts = options ?: manager.getAppWidgetOptions(widgetId)
            val minWidth = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH)
            val minHeight = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT)
            val maxWidth = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH)
            val maxHeight = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
            val landscape = context.resources.configuration.orientation ==
                Configuration.ORIENTATION_LANDSCAPE
            val widthDp = if (landscape) {
                if (maxWidth > 0) maxWidth else minWidth
            } else {
                if (minWidth > 0) minWidth else maxWidth
            }
            val heightDp = if (landscape) {
                if (minHeight > 0) minHeight else maxHeight
            } else {
                if (maxHeight > 0) maxHeight else minHeight
            }
            val compact = (widthDp in 1..219) || (heightDp in 1..119)
            val veryCompact = heightDp in 1..119
            Log.d(
                "LanJuWidget",
                "widget $widgetId widthDp=$widthDp heightDp=$heightDp " +
                    "compact=$compact veryCompact=$veryCompact"
            )
            views.setTextViewTextSize(
                R.id.widget_note,
                TypedValue.COMPLEX_UNIT_SP,
                if (compact) 14f else 18f
            )
            views.setTextViewTextSize(
                R.id.widget_title,
                TypedValue.COMPLEX_UNIT_SP,
                if (compact) 9f else 10f
            )
            views.setTextViewTextSize(
                R.id.widget_url,
                TypedValue.COMPLEX_UNIT_SP,
                if (compact) 10f else 11f
            )
            views.setViewVisibility(
                R.id.widget_title,
                if (veryCompact) View.GONE else View.VISIBLE
            )

            if (url.isNotEmpty()) {
                views.setViewVisibility(R.id.widget_url, View.VISIBLE)
                views.setTextViewText(R.id.widget_url, url)
            } else {
                views.setViewVisibility(R.id.widget_url, View.GONE)
            }
            val pending = PendingIntent.getActivity(
                context,
                1,
                openIntent(context, url, true),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_root, pending)
            manager.updateAppWidget(widgetId, views)
        }
    }

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (id in appWidgetIds) {
            updateWidget(context, appWidgetManager, id, null)
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle
    ) {
        updateWidget(context, appWidgetManager, appWidgetId, newOptions)
    }
}
