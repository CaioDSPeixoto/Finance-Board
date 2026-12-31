package br.com.financeboard.caju;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

public final class Entrada extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null && state.getBoolean("aguardando")) return;
        if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED &&
                !getPreferences(MODE_PRIVATE).getBoolean("consultado", false)) {
            getPreferences(MODE_PRIVATE).edit().putBoolean("consultado", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        } else abrir();
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putBoolean("aguardando", !isFinishing());
    }
    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == 1) abrir();
    }
    @android.annotation.TargetApi(25)
    private android.content.pm.ShortcutInfo atalho(String rota, String nome) {
        return new android.content.pm.ShortcutInfo.Builder(this, rota).setShortLabel(nome)
            .setIntent(new Intent(this, Entrada.class).setAction(rota))
            .setIcon(android.graphics.drawable.Icon.createWithResource(this, R.mipmap.caju)).build();
    }
    private void abrir() {
        if (Build.VERSION.SDK_INT >= 25) {
            try {
                android.content.pm.ShortcutManager manager = getSystemService(android.content.pm.ShortcutManager.class);
                if (manager.getDynamicShortcuts().isEmpty()) manager.setDynamicShortcuts(java.util.Arrays.asList(
                    atalho("lancamentos","Lançamentos"), atalho("planejamento","Planejar"), atalho("metas","Metas")));
            } catch (RuntimeException ignored) { /* O launcher pode recusar atalhos. */ }
        }
        Intent destino = new Intent(this, LauncherActivity.class);
        String acao = getIntent().getAction();
        if ("lancamentos".equals(acao) || "planejamento".equals(acao) || "metas".equals(acao)) {
            destino.setData(android.net.Uri.parse(getString(R.string.start_url) + acao));
        }
        // Browser Helper precisa desta flag para não relançar a atividade durante a transição.
        startActivity(destino.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }
}
