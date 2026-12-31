package jeu.petitsoldat;

import android.app.Activity;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

/**
 * Toute l'application : un écran, la page du jeu dedans, en plein écran. Le jeu est rangé dans l'application, il n'y a pas de réseau.
 * Pas de lambda ici : l'outil qui fabrique le .dex (dx) ne les connaît pas.
 */
public final class Principale extends Activity {
    static final String PAGE = "file:///android_asset/petit-soldat.html";

    private FrameLayout cadre;
    private WebView vue;
    private boolean devant;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) w.setDecorFitsSystemWindows(false);

        cadre = new FrameLayout(this);
        cadre.setBackgroundColor(getColor(R.color.fond));
        cadre.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets i) {
                return placeAuClavier(i);
            }
        });
        setContentView(cadre);
        pleinEcran();
    }

    /** Le clavier (nom du personnage, partie à coller) prend sa place en bas : le jeu se resserre au-dessus. */
    private WindowInsets placeAuClavier(WindowInsets i) {
        if (Build.VERSION.SDK_INT >= 30) {
            cadre.setPadding(0, 0, 0, i.getInsets(WindowInsets.Type.ime()).bottom);
            // déjà compté : sinon les WebView récentes se resserrent une deuxième fois
            return new WindowInsets.Builder(i).setInsets(WindowInsets.Type.ime(), Insets.NONE).build();
        }
        int bas = i.getSystemWindowInsetBottom();
        cadre.setPadding(0, 0, 0, bas > getResources().getDisplayMetrics().heightPixels / 6 ? bas : 0);      // moins que ça : la barre du téléphone, qui va se cacher
        return i;
    }

    private void ouvre() {
        cadre.removeAllViews();
        try {
            vue = new WebView(this);
        } catch (RuntimeException pasDeVue) {          // composant absent, ou en pleine mise à jour
            TextView t = new TextView(this);
            t.setText(R.string.sans_vue);
            t.setTextColor(0xFFF9EFD6);
            t.setTextSize(18);
            t.setGravity(Gravity.CENTER);
            t.setPadding(60, 60, 60, 60);
            cadre.addView(t, plein());
            return;
        }
        WebSettings s = vue.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setTextZoom(100);                            // la mise en page est réglée au pixel : la taille de police du téléphone la casserait
        s.setAllowFileAccess(false);                   // la page du jeu reste lisible : elle est dans l'application
        s.setAllowContentAccess(false);
        vue.setBackgroundColor(getColor(R.color.fond));
        vue.setOverScrollMode(View.OVER_SCROLL_NEVER);
        vue.setVerticalScrollBarEnabled(false);
        vue.setHorizontalScrollBarEnabled(false);
        vue.addJavascriptInterface(new Coffre(getApplicationContext()), "Appli");
        vue.setWebViewClient(new WebViewClient() {
            /** La page ne mène nulle part ailleurs. */
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !PAGE.equals(r.getUrl().buildUpon().fragment(null).build().toString());
            }

            /** Plus de mémoire : Android a fermé la page. On la rouvre (tout de suite, ou au retour) au lieu de laisser l'application se fermer. */
            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                if (v == vue) {
                    ferme();
                    if (devant) ouvre();
                }
                return true;
            }
        });
        cadre.addView(vue, plein());
        vue.requestFocus();
        vue.loadUrl(PAGE);
    }

    private void ferme() {
        if (vue == null) return;
        cadre.removeView(vue);
        vue.destroy();
        vue = null;
    }

    private static ViewGroup.LayoutParams plein() {
        return new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }

    @SuppressWarnings("deprecation")
    private void pleinEcran() {
        View d = getWindow().getDecorView();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = d.getWindowInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else {
            d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean devant) {
        super.onWindowFocusChanged(devant);
        if (devant) pleinEcran();
    }

    @Override
    protected void onResume() {
        super.onResume();
        devant = true;
        if (vue == null) ouvre(); else vue.onResume();
    }

    /** La page apprend qu'on ne la voit plus : le jeu se met en pause et garde la partie. */
    @Override
    protected void onPause() {
        devant = false;
        if (vue != null) vue.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        ferme();
        super.onDestroy();
    }

    /** Bouton « retour » : le jeu ferme ce qui est ouvert, ou se met en pause. Sur l'écran-titre, l'application passe derrière sans se fermer. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (vue == null) {
            super.onBackPressed();
            return;
        }
        vue.evaluateJavascript("!!(window.__retourAppli && window.__retourAppli())", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String fait) {
                if (!"true".equals(fait)) moveTaskToBack(true);
            }
        });
    }
}
