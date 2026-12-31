package jeu.petitsoldat;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.content.res.Configuration;
import android.graphics.Insets;
import android.os.Build;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.widget.FrameLayout;
import java.io.InputStream;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;

/** Le vrai code et les vraies ressources de l'application, sur Android 8, 11 et 15, sans téléphone. La page, elle, est essayée par tests/smoke.mjs et tests/appli.test.mjs. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 30, 35})
public class ApplicationTest {
    private ActivityController<Principale> c;
    private Principale a;

    @Before
    public void ouvre() {
        c = Robolectric.buildActivity(Principale.class);
        a = c.create().start().postCreate(null).resume().visible().windowFocusChanged(true).get();
    }

    private FrameLayout cadre() {
        return (FrameLayout) ((ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0);
    }

    /** La page, ou null si elle est fermée. */
    private WebView vue() {
        assertTrue("jamais deux pages l'une sur l'autre", cadre().getChildCount() <= 1);
        return (WebView) cadre().getChildAt(0);
    }

    private void androidFermeLaPage() {
        WebView v = vue();
        assertTrue("l'application survit", shadowOf(v).getWebViewClient().onRenderProcessGone(v, null));
    }

    @Test
    public void laPageEstDansLApplication() throws Exception {
        assertEquals(Principale.PAGE, shadowOf(vue()).getLastLoadedUrl());
        try (InputStream i = a.getAssets().open("petit-soldat.html")) {
            assertTrue(i.available() > 1_000_000);
        }
        assertTrue(vue().getSettings().getJavaScriptEnabled());
        assertEquals("la taille de police du téléphone ne casse pas la mise en page", 100, vue().getSettings().getTextZoom());
        assertNotNull(shadowOf(vue()).getJavascriptInterface("Appli"));
        assertEquals("Petit Soldat", a.getApplicationInfo().loadLabel(a.getPackageManager()).toString());
        assertNotNull(a.getDrawable(R.mipmap.icone));
        assertNull("aucune permission", a.getPackageManager().getPackageInfo(a.getPackageName(), android.content.pm.PackageManager.GET_PERMISSIONS).requestedPermissions);
    }

    @Test
    public void pleinEcran() {
        assertNull(a.getActionBar());
        if (Build.VERSION.SDK_INT >= 28) assertEquals("jusque sous la caméra", 1, a.getWindow().getAttributes().layoutInDisplayCutoutMode);
        if (Build.VERSION.SDK_INT < 30) assertTrue((a.getWindow().getDecorView().getSystemUiVisibility() & View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY) != 0);
    }

    @Test
    public void leClavierPrendSaPlace() {
        if (Build.VERSION.SDK_INT < 30) return;
        WindowInsets i = new WindowInsets.Builder().setInsets(WindowInsets.Type.ime(), Insets.of(0, 0, 0, 300)).setInsets(WindowInsets.Type.displayCutout(), Insets.of(0, 40, 0, 0)).build();
        WindowInsets reste = cadre().dispatchApplyWindowInsets(i);
        assertEquals(300, cadre().getPaddingBottom());
        assertEquals("pas compté deux fois", 0, reste.getInsets(WindowInsets.Type.ime()).bottom);
        assertEquals("la page connaît la place de la caméra", 40, reste.getInsets(WindowInsets.Type.displayCutout()).top);
        cadre().dispatchApplyWindowInsets(new WindowInsets.Builder().build());
        assertEquals(0, cadre().getPaddingBottom());
    }

    @Test
    public void lesPartiesRestent() {
        Coffre k = (Coffre) shadowOf(vue()).getJavascriptInterface("Appli");
        assertNull(k.lis("x"));
        assertTrue(k.pose("x", "é«1»"));
        assertEquals("é«1»", new Coffre(a).lis("x"));
        k.efface("x");
        assertNull(k.lis("x"));
    }

    @Test
    public void lePressePapiersNeDitQueLesParties() {
        Coffre k = (Coffre) shadowOf(vue()).getJavascriptInterface("Appli");
        assertTrue(k.copie("autre chose"));
        assertEquals("", k.colle());
        assertTrue(k.copie("{\"jeu\":\"petit-soldat\"}"));
        assertEquals("{\"jeu\":\"petit-soldat\"}", k.colle());
    }

    @Test
    public void leBoutonRetourDemandeAuJeu() {
        a.onBackPressed();
        assertTrue(shadowOf(vue()).getLastEvaluatedJavascript().contains("__retourAppli"));
        ValueCallback<String> reponse = shadowOf(vue()).getLastEvaluatedJavascriptCallback();
        reponse.onReceiveValue("true");
        reponse.onReceiveValue("false");
        assertFalse("elle passe derrière, elle ne se ferme pas", a.isFinishing());
    }

    @Test
    public void laPageFermeeRevient() {
        WebView avant = vue();
        androidFermeLaPage();
        assertNotNull(vue());
        assertNotSame(avant, vue());
        assertEquals(Principale.PAGE, shadowOf(vue()).getLastLoadedUrl());
    }

    @Test
    public void laPageFermeeDerriereAttendLeRetour() {
        c.pause().stop();
        assertTrue(shadowOf(vue()).wasOnPauseCalled());
        androidFermeLaPage();
        assertNull(vue());
        c.restart().start().resume();
        assertNotNull(vue());
        c.pause().stop().destroy();
    }

    @Test
    public void tournerGardeLaPage() {
        WebView v = vue();
        Configuration n = new Configuration(a.getResources().getConfiguration());
        n.orientation = Configuration.ORIENTATION_LANDSCAPE;
        n.screenWidthDp = 800;
        n.screenHeightDp = 360;
        c.configurationChange(n);
        assertSame(a, c.get());
        assertSame(v, vue());
    }
}
