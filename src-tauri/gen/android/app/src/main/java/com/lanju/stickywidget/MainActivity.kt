package com.lanju.stickywidget

import android.Manifest
import android.annotation.SuppressLint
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
    webView.addJavascriptInterface(WidgetBridge(this), "LanJuWidget")
  }
}

// Bridge for window.LanJuWidget.setNote(noteText, url) and openUrl(url).
class WidgetBridge(private val activity: MainActivity) {
  @SuppressLint("SetTextI18n")
  @JavascriptInterface
  fun setNote(noteText: String, url: String) {
    activity.runOnUiThread {
      val needed = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
        activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) !=
        PackageManager.PERMISSION_GRANTED
      if (needed) {
        activity.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS)) { granted ->
          StickyWidgetProviderWidget.saveNoteWithoutNotify(activity, noteText, url)
          if (granted == true) {
            StickyWidgetProviderWidget.showLockScreenNote(activity, noteText, url)
          }
        }
      } else {
        StickyWidgetProviderWidget.saveNote(activity, noteText, url)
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
