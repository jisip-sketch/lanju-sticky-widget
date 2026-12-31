package com.lanju.stickywidget

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webView.addJavascriptInterface(WidgetBridge(this, webView), "LanJuWidget")
  }
}

// Bridge for window.LanJuWidget.setNote(noteText, url) and openUrl(url).
class WidgetBridge(private val activity: MainActivity, private val webView: WebView) {
  // Tells the app screen whether the lock-screen note can show.
  private fun sendNotifyState(allowed: Boolean) {
    webView.post {
      webView.evaluateJavascript(
        "window.__stickyNotifyPermission && window.__stickyNotifyPermission($allowed)",
        null
      )
    }
  }

  private fun notificationsAllowed(): Boolean =
    (activity.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager)
      .areNotificationsEnabled()

  @SuppressLint("SetTextI18n")
  @JavascriptInterface
  fun setNote(noteText: String, url: String) {
    activity.runOnUiThread {
      val needed = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
        activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) !=
        PackageManager.PERMISSION_GRANTED
      if (needed) {
        activity.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS)) { _ ->
          StickyWidgetProviderWidget.saveNoteWithoutNotify(activity, noteText, url)
          val allowed = activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED && notificationsAllowed()
          if (allowed) {
            StickyWidgetProviderWidget.showLockScreenNote(activity, noteText, url)
          }
          sendNotifyState(allowed)
        }
      } else {
        StickyWidgetProviderWidget.saveNote(activity, noteText, url)
        sendNotifyState(notificationsAllowed())
      }
    }
  }

  @JavascriptInterface
  fun openUrl(url: String) {
    if (url.isEmpty()) return
    activity.runOnUiThread {
      try {
        activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
      } catch (e: Exception) {
        // No browser available.
      }
    }
  }
}
