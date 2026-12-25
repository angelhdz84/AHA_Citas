package com.ahacitas.app;

import android.annotation.SuppressLint;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;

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
                            public void onWrite(PageRange[] pages, ParcelFileDescriptor destination, CancellationSignal cancellationSignal, PrintDocumentAdapter.WriteResultCallback callback) {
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

    /* Comparte un pase PNG + texto por la hoja nativa (WhatsApp, mensajes, etc.).
       El archivo se guarda en cache y se expone con FileProvider. */
    @JavascriptInterface
    public void compartir(final String texto, final String base64Png, final String nombreArchivo) {
        final Context ctx = context.getApplicationContext();
        final String textoFinal = texto == null ? "" : texto;
        new Handler(Looper.getMainLooper()).post(new Runnable() {
            @Override
            public void run() {
                try {
                    Intent send = new Intent(Intent.ACTION_SEND);
                    if (base64Png != null && !base64Png.isEmpty()) {
                        File dir = new File(ctx.getCacheDir(), "pases");
                        if (!dir.exists()) dir.mkdirs();
                        String seguro = (nombreArchivo == null || nombreArchivo.trim().isEmpty())
                            ? "pase-cita.png" : nombreArchivo.replaceAll("[^A-Za-z0-9._-]", "_");
                        if (!seguro.toLowerCase().endsWith(".png")) seguro += ".png";
                        File archivo = new File(dir, seguro);
                        FileOutputStream out = new FileOutputStream(archivo);
                        try {
                            out.write(Base64.decode(base64Png, Base64.DEFAULT));
                        } finally {
                            out.close();
                        }
                        Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", archivo);
                        send.setType("image/png");
                        send.putExtra(Intent.EXTRA_STREAM, uri);
                        send.setClipData(ClipData.newRawUri("pase", uri));
                        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    } else {
                        send.setType("text/plain");
                    }
                    send.putExtra(Intent.EXTRA_SUBJECT, "Pase de cita");
                    send.putExtra(Intent.EXTRA_TEXT, textoFinal);
                    Intent chooser = Intent.createChooser(send, "Compartir pase de cita");
                    chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    ctx.startActivity(chooser);
                } catch (Exception e) {
                    try {
                        Intent send = new Intent(Intent.ACTION_SEND);
                        send.setType("text/plain");
                        send.putExtra(Intent.EXTRA_TEXT, textoFinal);
                        Intent chooser = Intent.createChooser(send, "Compartir pase de cita");
                        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        ctx.startActivity(chooser);
                    } catch (Exception ignored) { /* sin apps para compartir */ }
                }
            }
        });
    }
}
