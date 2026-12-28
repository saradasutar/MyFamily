package com.sutartech.myfamily;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.Dialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintManager;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.JSONObject;
import java.io.OutputStream;
import java.util.Collections;
import java.util.Locale;
import java.util.UUID;

/** The private dashboard remains the source of truth. No family data is embedded in this app. */
public final class MainActivity extends Activity {
    static final String ORIGIN = "https://saradasutar.github.io";
    static final String HOME = ORIGIN + "/MyFamily/?source=android";
    static final int PICK_FILE = 1201, SAVE_CSV = 1202;
    static final int MAX_EXPORT = 8 * 1024 * 1024;
    private FrameLayout root, startup;
    private TextView startupMessage;
    private Button retry;
    private WebView web, popupWeb;
    private Dialog popup;
    private ValueCallback<Uri[]> fileCallback;
    private byte[] pendingCsv;
    private String exportNonce;
    private boolean mainFailed = false, hasLoaded = false;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        WebView.setWebContentsDebuggingEnabled(false);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(91,67,181));
        setContentView(root);
        applyInsets(root);
        web = createWebView(false);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        startup = new FrameLayout(this);
        startup.setBackgroundColor(Color.rgb(247,245,251));
        root.addView(startup, new FrameLayout.LayoutParams(-1,-1));
        LinearLayout content=new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setGravity(Gravity.CENTER);
        content.setPadding(dp(20), dp(20), dp(20), dp(20));
        ImageView icon=new ImageView(this);
        icon.setImageResource(R.drawable.family_icon);
        content.addView(icon,new LinearLayout.LayoutParams(dp(110),dp(110)));
        TextView title=new TextView(this);title.setText("MyFamily");title.setTextSize(28);title.setTextColor(Color.rgb(40,34,64));title.setGravity(Gravity.CENTER);
        title.setPadding(0,dp(15),0,dp(9));content.addView(title);
        startupMessage=new TextView(this);startupMessage.setText("Opening your family dashboard…");startupMessage.setTextSize(15);startupMessage.setGravity(Gravity.CENTER);startupMessage.setTextColor(Color.rgb(85,80,108));content.addView(startupMessage);
        retry=new Button(this);retry.setText("Retry");retry.setVisibility(View.GONE);
        retry.setOnClickListener(v->loadHome());content.addView(retry);
        FrameLayout.LayoutParams cp=new FrameLayout.LayoutParams(-1,-2,Gravity.CENTER);startup.addView(content,cp);
        if (saved == null || web.restoreState(saved) == null) loadHome();
    }

    private int dp(int n){ return Math.round(n*getResources().getDisplayMetrics().density); }
    private void applyInsets(View view){
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            view.setOnApplyWindowInsetsListener((v,insets)->{
                Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                Insets ime=insets.getInsets(WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,Math.max(bars.bottom,ime.bottom));
                return insets;
            });
            view.requestApplyInsets();
        } else {
            getWindow().setStatusBarColor(Color.rgb(91,67,181));
            getWindow().setNavigationBarColor(Color.rgb(91,67,181));
        }
    }
    private static boolean dashboard(Uri uri){
        if(uri==null||!"https".equalsIgnoreCase(uri.getScheme())||!"saradasutar.github.io".equalsIgnoreCase(uri.getHost())||uri.getUserInfo()!=null||(uri.getPort()!=-1&&uri.getPort()!=443))return false;
        String path=uri.getPath();
        if(path==null||path.contains("/../")||path.contains("/./")||path.endsWith("/..")||path.endsWith("/."))return false;
        return path.equals("/MyFamily")||path.startsWith("/MyFamily/");
    }
    private static boolean dashboard(String uri){return uri!=null&&dashboard(Uri.parse(uri));}
    private void loadHome(){
        mainFailed=false;startup.setVisibility(View.VISIBLE);
        startupMessage.setText("Opening your family dashboard…");retry.setVisibility(View.GONE);
        web.loadUrl(HOME);
    }
    private void errorPage(String message){
        mainFailed=true;startupMessage.setText(message);retry.setVisibility(View.VISIBLE);startup.setVisibility(View.VISIBLE);
    }
    private void openExternal(Uri uri){
        String scheme=uri.getScheme()==null?"":uri.getScheme().toLowerCase(Locale.ROOT);
        if(!scheme.equals("https")&&!scheme.equals("mailto")&&!scheme.equals("tel"))return;
        try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}
        catch(ActivityNotFoundException e){notice("No app is available to open this link.");}
    }
    private void notice(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    private WebView createWebView(boolean isPopup){
        WebView view=new WebView(this);
        view.setBackgroundColor(Color.WHITE);
        WebSettings s=view.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(!isPopup);s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setBuiltInZoomControls(false);s.setDisplayZoomControls(false);
        if(Build.VERSION.SDK_INT>=26)s.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(view,false);
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){
                Uri url=request.getUrl();
                if(!request.isForMainFrame()){
                    String scheme=url.getScheme();
                    return !("https".equals(scheme)||"about".equals(scheme)||"blob".equals(scheme));
                }
                if(dashboard(url)||(isPopup&&"about:blank".equals(url.toString())))return false;
                if(request.hasGesture()||isPopup){openExternal(url);if(isPopup)v.post(()->closePopup());}
                return true;
            }
            @Override public void onPageFinished(WebView v,String url){
                if(!isPopup&&dashboard(url)&&!mainFailed){
                    hasLoaded=true;startup.setVisibility(View.GONE);
                }
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){
                if(!isPopup&&req.isForMainFrame())errorPage("Cannot connect to MyFamily. Check your internet connection and retry.");
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,android.webkit.WebResourceResponse error){
                if(!isPopup&&req.isForMainFrame()&&error.getStatusCode()>=400)errorPage("MyFamily is temporarily unavailable. Please retry.");
            }
            @Override public void onReceivedSslError(WebView v,SslErrorHandler handler,android.net.http.SslError error){
                handler.cancel();
                if(!isPopup&&!hasLoaded)errorPage("A secure connection could not be established.");
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> result,FileChooserParams params){
                if(!dashboard(web.getUrl()))return false;
                if(fileCallback!=null)fileCallback.onReceiveValue(null);fileCallback=result;
                try{startActivityForResult(params.createIntent().addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),PICK_FILE);}
                catch(ActivityNotFoundException e){fileCallback.onReceiveValue(null);fileCallback=null;notice("No file picker is available.");}
                return true;
            }
            @Override public boolean onCreateWindow(WebView v,boolean dialog,boolean userGesture,android.os.Message message){
                if(isPopup||!userGesture||!dashboard(v.getUrl()))return false;
                closePopup();
                popup=new Dialog(MainActivity.this,android.R.style.Theme_Material_Light_NoActionBar);
                popupWeb=createWebView(true);
                LinearLayout layout=new LinearLayout(MainActivity.this);layout.setOrientation(LinearLayout.VERTICAL);layout.setBackgroundColor(Color.WHITE);
                LinearLayout toolbar=new LinearLayout(MainActivity.this);toolbar.setOrientation(LinearLayout.HORIZONTAL);toolbar.setPadding(dp(8),dp(8),dp(8),0);
                Button print=new Button(MainActivity.this);print.setText("Print / Save PDF");
                print.setOnClickListener(b->{if(popupWeb!=null)printPage(popupWeb);});toolbar.addView(print,new LinearLayout.LayoutParams(0,-2,1));
                Button close=new Button(MainActivity.this);close.setText("Close");close.setOnClickListener(b->closePopup());toolbar.addView(close);
                layout.addView(toolbar);layout.addView(popupWeb,new LinearLayout.LayoutParams(-1,0,1));popup.setContentView(layout);
                final Dialog thisPopup=popup;final WebView thisPopupWeb=popupWeb;
                popup.setOnDismissListener(d->{thisPopupWeb.stopLoading();thisPopupWeb.destroy();if(popup==thisPopup){popupWeb=null;popup=null;}});
                popup.show();Window w=popup.getWindow();if(w!=null){w.setLayout(-1,-1);if(Build.VERSION.SDK_INT>=30){w.setDecorFitsSystemWindows(false);layout.setOnApplyWindowInsetsListener((el,insets)->{Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());el.setPadding(bars.left,bars.top,bars.right,bars.bottom);return insets;});layout.requestApplyInsets();}}
                ((WebView.WebViewTransport)message.obj).setWebView(popupWeb);message.sendToTarget();return true;
            }
            @Override public void onCloseWindow(WebView v){if(isPopup)closePopup();}
        });
        if(!isPopup)installExportListener(view);
        view.setDownloadListener((url,userAgent,disposition,mime,length)->{
            if(url!=null&&url.startsWith("blob:"+ORIGIN+"/")&&dashboard(web.getUrl())&&!isPopup)exportBlob(view,url);
            else if(url!=null&&"https".equalsIgnoreCase(Uri.parse(url).getScheme()))openExternal(Uri.parse(url));
            else notice("Open the web version to download this file.");
        });
        return view;
    }
    private void closePopup(){Dialog closing=popup;popup=null;popupWeb=null;if(closing!=null)closing.dismiss();}
    private void printPage(WebView view){
        PrintManager manager=(PrintManager)getSystemService(PRINT_SERVICE);
        if(manager!=null)manager.print("MyFamily report",view.createPrintDocumentAdapter("MyFamily report"),null);
    }
    private void installExportListener(WebView view){
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        WebViewCompat.addWebMessageListener(view,"MyFamilyNativeExport",Collections.singleton(ORIGIN),(source,message,origin,mainFrame,reply)->{
            if(!mainFrame||!ORIGIN.equals(origin.toString())||!dashboard(source.getUrl())||exportNonce==null||source!=web)return;
            try{
                JSONObject data=new JSONObject(message.getData());
                if(!exportNonce.equals(data.optString("nonce")))return;
                exportNonce=null;
                String encoded=data.optString("base64");
                if(encoded.length()>((MAX_EXPORT+2)/3)*4+4||encoded.isEmpty()){notice("The export is empty or too large.");return;}
                byte[] bytes=Base64.decode(encoded,Base64.DEFAULT);
                if(bytes.length>MAX_EXPORT){notice("The export is too large.");return;}
                pendingCsv=bytes;
                Intent create=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                create.addCategory(Intent.CATEGORY_OPENABLE);create.setType("text/csv");
                create.putExtra(Intent.EXTRA_TITLE,"MyFamily-export.csv");
                startActivityForResult(create,SAVE_CSV);
            }catch(Exception e){pendingCsv=null;notice("Could not prepare the export. Try the web version.");}
        });
    }
    private void exportBlob(WebView view,String url){
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){notice("Update Android System WebView to export files.");return;}
        if(pendingCsv!=null||exportNonce!=null){notice("Another export is in progress.");return;}
        exportNonce=UUID.randomUUID().toString();
        String nonce=exportNonce;
        String js="(async()=>{try{let r=await fetch("+JSONObject.quote(url)+"),b=await r.blob();if(!b.type.startsWith('text/csv')||b.size>"+MAX_EXPORT+"){MyFamilyNativeExport.postMessage(JSON.stringify({nonce:"+JSONObject.quote(nonce)+",base64:''}));return;}let f=new FileReader();f.onload=()=>MyFamilyNativeExport.postMessage(JSON.stringify({nonce:"+JSONObject.quote(nonce)+",base64:String(f.result).split(',')[1]}));f.readAsDataURL(b);}catch(e){MyFamilyNativeExport.postMessage(JSON.stringify({nonce:"+JSONObject.quote(nonce)+",base64:''}));}})();";
        view.evaluateJavascript(js,null);
        view.postDelayed(()->{if(nonce.equals(exportNonce)){exportNonce=null;notice("Export preparation timed out. Try again.");}},10000);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==PICK_FILE){if(fileCallback!=null){fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));fileCallback=null;}}
        else if(request==SAVE_CSV){byte[] bytes=pendingCsv;pendingCsv=null;if(result==RESULT_OK&&data!=null&&data.getData()!=null&&bytes!=null){try(OutputStream out=getContentResolver().openOutputStream(data.getData())){if(out==null)throw new IllegalStateException("No output");out.write(bytes);notice("CSV export saved.");}catch(Exception e){notice("Could not save the CSV export.");}}}
    }
    @Override public void onBackPressed(){
        if(popup!=null){closePopup();return;}
        if(web==null||!dashboard(web.getUrl())){super.onBackPressed();return;}
        web.evaluateJavascript("(function(){let d=document.querySelector('dialog[open]');if(d){d.close();return true;}let s=document.getElementById('sidebar');if(s&&s.classList.contains('open')){document.getElementById('menuButton')?.click();return true;}let h=document.querySelector('#view-home.active');let shell=document.getElementById('appShell');if(!h&&shell&&!shell.classList.contains('hidden')){document.querySelector('#sidebar [data-view=home]')?.click();return true;}return false;})()",value->{if("true".equals(value))return;if(web.canGoBack())web.goBack();else new AlertDialog.Builder(this).setTitle("Close MyFamily?").setMessage("You can reopen the dashboard whenever you need it.").setNegativeButton("Stay",null).setPositiveButton("Close",(d,w)->finish()).show();});
    }
    @Override protected void onSaveInstanceState(Bundle out){super.onSaveInstanceState(out);if(web!=null)web.saveState(out);}
    @Override protected void onPause(){super.onPause();if(web!=null)web.onPause();}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onDestroy(){if(fileCallback!=null){fileCallback.onReceiveValue(null);fileCallback=null;}pendingCsv=null;exportNonce=null;closePopup();if(web!=null){web.stopLoading();((ViewGroup)web.getParent()).removeView(web);web.destroy();web=null;}super.onDestroy();}
}
