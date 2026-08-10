package com.ahacitas.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.media.ImageFormat;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.webkit.WebViewClient;

@SuppressLint("SetJavaScriptEnabled")
public class AhaNativeBridge {

    private final Context context;

    public AhaNativeBridge(Context context) {
        this.context = context;
    }

    @JavascriptInterface
    public void imprimirHtml(final String html) {
        new Handler(Looper.getMainLooper()).post(new Runnable() {
            @Override
            public void run() {
                WebView web = new WebView(context);
                web.getSettings().setJavaScriptEnabled(true);
                web.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        String jobName = "AHA Citas - Reporte";
                        PrintManager pm = (PrintManager) context.getSystemService(Context.PRINT_SERVICE);
                        final PrintDocumentAdapter originalAdapter = view.createPrintDocumentAdapter(jobName);
                        PrintDocumentAdapter adapter = new PrintDocumentAdapter() {
                            @Override
                            public void onStart() { originalAdapter.onStart(); }
                            @Override
                            public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes, CancellationSignal cancellationSignal, PrintDocumentAdapter.LayoutResultCallback callback, Bundle extras) {
                                originalAdapter.onLayout(oldAttributes, newAttributes, cancellationSignal, callback, extras);
                            }
                            @Override
                            public void onWrite(ImageFormat[] pages, ParcelFileDescriptor destination, CancellationSignal cancellationSignal, PrintDocumentAdapter.WriteResultCallback callback) {
                                originalAdapter.onWrite(pages, destination, cancellationSignal, callback);
                            }
                            @Override
                            public void onFinish() {
                                originalAdapter.onFinish();
                                view.destroy();
                            }
                        };
                        pm.print(jobName, adapter, new PrintAttributes.Builder().build());
                    }
                });
                web.loadDataWithBaseURL("file:///android_asset/public/", html, "text/html", "UTF-8", null);
            }
        });
    }
}
