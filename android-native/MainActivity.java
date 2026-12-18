package com.bigbulls.globalmarket;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  private static final int FILE_CHOOSER_REQUEST = 7814;
  private ValueCallback<Uri[]> filePathCallback;

  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(BigbullsUpdaterPlugin.class);
    super.onCreate(savedInstanceState);
    WebView webView = getBridge().getWebView();
    if (webView != null) {
      webView.setWebChromeClient(new WebChromeClient() {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
          if (filePathCallback != null) filePathCallback.onReceiveValue(null);
          filePathCallback = callback;
          Intent intent;
          try {
            intent = params.createIntent();
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            startActivityForResult(intent, FILE_CHOOSER_REQUEST);
          } catch (Exception e) {
            filePathCallback = null;
            return false;
          }
          return true;
        }
      });
    }
  }

  @Override
  protected void onActivityResult(int requestCode, int resultCode, Intent data) {
    super.onActivityResult(requestCode, resultCode, data);
    if (requestCode == FILE_CHOOSER_REQUEST) {
      if (filePathCallback != null) {
        Uri[] results = null;
        if (resultCode == Activity.RESULT_OK && data != null) {
          if (data.getClipData() != null) {
            int count = data.getClipData().getItemCount();
            results = new Uri[count];
            for (int i = 0; i < count; i++) results[i] = data.getClipData().getItemAt(i).getUri();
          } else if (data.getData() != null) {
            results = new Uri[] { data.getData() };
          }
        }
        filePathCallback.onReceiveValue(results);
        filePathCallback = null;
      }
    }
  }
}
