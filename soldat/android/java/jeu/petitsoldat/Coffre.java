package jeu.petitsoldat;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;

import java.io.File;

/** Ce que la page du jeu voit sous le nom window.Appli (voir src/appli.js). Rien d'autre du téléphone ne lui est ouvert. */
final class Coffre {
    private static final long PRESQUE_PLEIN = 2_000_000;       // octets

    private final SharedPreferences parties;
    private final File dossier;
    private final ClipboardManager pressePapiers;

    Coffre(Context c) {
        parties = c.getSharedPreferences("parties", Context.MODE_PRIVATE);
        dossier = c.getFilesDir();
        pressePapiers = (ClipboardManager) c.getSystemService(Context.CLIPBOARD_SERVICE);
    }

    @JavascriptInterface
    public String lis(String cle) {
        return parties.getString(cle, null);
    }

    /**
     * Le jeu garde la partie souvent, en pleine action : on écrit en arrière-plan pour ne pas figer l'image, et Android attend que ce soit
     * fini avant de fermer l'application. Si le téléphone est presque plein, on attend l'écriture, pour dire à la page si elle a échoué.
     */
    @JavascriptInterface
    public boolean pose(String cle, String texte) {
        SharedPreferences.Editor e = parties.edit().putString(cle, texte);
        if (dossier.getUsableSpace() < PRESQUE_PLEIN) return e.commit();
        e.apply();
        return true;
    }

    @JavascriptInterface
    public void efface(String cle) {
        parties.edit().remove(cle).apply();
    }

    @JavascriptInterface
    public boolean copie(String texte) {
        try {
            pressePapiers.setPrimaryClip(ClipData.newPlainText("Petit Soldat", texte));
            return true;
        } catch (RuntimeException refus) {
            return false;
        }
    }

    /** Le texte copié, seulement si c'est une partie du jeu : la page ne voit rien d'autre du presse-papiers. */
    @JavascriptInterface
    public String colle() {
        try {
            ClipData d = pressePapiers.getPrimaryClip();
            CharSequence t = d == null || d.getItemCount() == 0 ? null : d.getItemAt(0).getText();
            String s = t == null ? "" : t.toString();
            return s.contains("petit-soldat") ? s : "";
        } catch (RuntimeException refus) {
            return "";
        }
    }
}
