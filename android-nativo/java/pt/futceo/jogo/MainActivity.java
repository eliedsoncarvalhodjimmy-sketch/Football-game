package pt.futceo.jogo;

import android.app.ActivityManager;
import android.app.AlertDialog;
import android.app.ApplicationExitInfo;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;
import android.os.Bundle;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

// 16/12/2026: ao instalar uma versão nova por cima, o WebView continuava a servir o código antigo da sua cache
// (erro de 5 de Julho já corrigido mas ainda visto na 1.2.6 e 1.2.7). Em cada versão nova a cache é limpa e a página
// recarregada. As gravações (IndexedDB) e as preferências não são tocadas.
public class MainActivity extends BridgeActivity {
  // 16/12/2026: com a app escondida, a WebView continua a correr (a simulação está protegida pelo SimulacaoService).
  @Override
  public void onPause() {
    super.onPause();
    try { getBridge().getWebView().onResume(); getBridge().getWebView().resumeTimers(); } catch (Exception e) { }
  }

  @Override
  public void onStop() {
    super.onStop();
    // Saiu da app por vontade própria: o arranque não falhou.
    if (!recriar) try { getSharedPreferences("futceo", MODE_PRIVATE).edit().putInt("arranques_falhados", 0).apply(); } catch (Exception e) { }
    try { getBridge().getWebView().onResume(); getBridge().getWebView().resumeTimers(); } catch (Exception e) { }
  }

  @Override
  public void onDestroy() {
    try { if (SimulacaoService.activo) stopService(new android.content.Intent(this, SimulacaoService.class)); else SimulacaoService.pararAoArrancar = true; } catch (Exception e) { }
    super.onDestroy();
  }

  /** A página caiu e a actividade vai abrir de novo (não é uma saída do utilizador). */
  private boolean recriar = false;

  /** Último aviso de memória do Android (onTrimMemory), para o relatório de um fecho. */
  static volatile String nivelMemoria = "normal";

  @Override
  public void onTrimMemory(int nivel) {
    super.onTrimMemory(nivel);
    nivelMemoria = nivel >= 15 ? "crítica" : nivel >= 10 ? "baixa" : nivel >= 5 ? "moderada" : "normal";
  }

  /** Guarda o motivo de um fecho (lido pela página com Simulacao.ultimoFecho()). */
  void guardarFecho(String texto) {
    try { getSharedPreferences("futceo", MODE_PRIVATE).edit().putString("ultimo_fecho", texto).apply(); } catch (Exception e) { }
  }
  void guardarFechoAgora(String texto) {
    try { getSharedPreferences("futceo", MODE_PRIVATE).edit().putString("ultimo_fecho", texto).commit(); } catch (Exception e) { }
  }

  // 29/12/2026: na 1.3.20 a app abria e fechava logo, sem dizer porquê. Agora: (1) o motivo do último fecho pergunta-se ao próprio
  // Android (11 ou mais recente); (2) um arranque só conta como bom quando a página o confirma (Simulacao.arranqueOk) ou quando o
  // utilizador sai da app; à segunda falha seguida pára-se antes de abrir a página, mostra-se o motivo e oferece-se o modo leve.
  static final int FALHAS_AVISO = 2;

  private void motivoDoSistema(SharedPreferences p) {
    if (Build.VERSION.SDK_INT < 30) return;
    try {
      ActivityManager am = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
      for (ApplicationExitInfo x : am.getHistoricalProcessExitReasons(getPackageName(), 0, 5)) {
        if (!getPackageName().equals(x.getProcessName())) continue;
        if (x.getTimestamp() <= p.getLong("fecho_visto", 0)) return;
        p.edit().putLong("fecho_visto", x.getTimestamp()).apply();
        boolean aVista = x.getImportance() <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND_SERVICE;
        String t = null;
        switch (x.getReason()) {
          case ApplicationExitInfo.REASON_CRASH: t = "erro da app"; break;
          case ApplicationExitInfo.REASON_CRASH_NATIVE: t = "erro interno do sistema (código nativo)"; break;
          case ApplicationExitInfo.REASON_ANR: t = "a app deixou de responder"; break;
          case ApplicationExitInfo.REASON_INITIALIZATION_FAILURE: t = "a app não conseguiu arrancar"; break;
          case ApplicationExitInfo.REASON_DEPENDENCY_DIED: t = "o WebView do Android fechou"; break;
          case ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE: t = "uso excessivo de recursos"; break;
          case ApplicationExitInfo.REASON_LOW_MEMORY: if (aVista) t = "falta de memória no telemóvel"; break;
          case ApplicationExitInfo.REASON_SIGNALED: if (aVista) t = "o Android fechou a app (sinal " + x.getStatus() + ")"; break;
          default: break;
        }
        // O motivo que a própria app guardou (mais preciso) tem prioridade.
        if (t != null && p.getString("ultimo_fecho", null) == null) {
          String d = x.getDescription();
          guardarFechoAgora(t + (d != null && !d.isEmpty() ? ": " + d : "") + " (memória usada " + x.getPss() / 1024 + " MB)");
        }
        return;
      }
    } catch (Throwable e) { }
  }

  /** Depois de falhas seguidas ao abrir: nada se carrega até o utilizador escolher. */
  private void arranqueComCuidado(SharedPreferences p, int falhas) {
    final WebView wv = getBridge().getWebView();
    final String url = getBridge().getLocalUrl();
    wv.stopLoading();
    wv.loadUrl("about:blank");
    String motivo = p.getString("ultimo_fecho", null);
    new AlertDialog.Builder(this)
      .setTitle("O FutCEO fechou-se ao abrir")
      .setMessage("Aconteceu " + falhas + " vezes seguidas.\n\nMotivo: " + (motivo != null ? motivo : "o Android não o indicou")
        + "\n\nAs tuas carreiras estão guardadas. O modo leve abre sem as imagens em memória. Se continuar, envia uma fotografia desta mensagem.")
      .setCancelable(false)
      .setPositiveButton("Modo leve", (d, k) -> wv.loadUrl(url + "/?leve=1"))
      .setNegativeButton("Abrir normalmente", (d, k) -> wv.loadUrl(url))
      .show();
  }

  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(SimulacaoPlugin.class);
    final SharedPreferences pref = getSharedPreferences("futceo", MODE_PRIVATE);
    motivoDoSistema(pref);
    final int falhas = pref.getInt("arranques_falhados", 0);
    pref.edit().putInt("arranques_falhados", falhas + 1).commit();
    super.onCreate(savedInstanceState);
    // 18/12/2026: se o sistema matar o processo da página (falta de memória), a app abre de novo em vez de fechar
    // ("FutCEO parou"); a simulação retoma ao abrir a carreira. 19/12/2026: o motivo fica guardado (a página mostra-o
    // ao abrir e põe-no no registo de erros).
    try {
      getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
          boolean caiu = Build.VERSION.SDK_INT >= 26 && detail.didCrash();
          int prio = Build.VERSION.SDK_INT >= 26 ? detail.rendererPriorityAtExit() : -1;
          guardarFecho(caiu ? "a página do jogo falhou (erro interno do WebView)" + (SimulacaoService.activo ? " durante a simulação" : "")
            : "o Android fechou a página do jogo por falta de memória" + (SimulacaoService.activo ? " durante a simulação" : "") + " (prioridade " + prio + ", memória " + nivelMemoria + ")");
          try { if (SimulacaoService.activo) stopService(new android.content.Intent(MainActivity.this, SimulacaoService.class)); } catch (Exception e) { }
          recriar = true;
          recreate();
          return true;
        }
      });
    } catch (Exception e) { }
    // 19/12/2026: com a app escondida (simulação com o ecrã desligado), a página mantém a prioridade e não é a primeira
    // a ser fechada pelo Android quando falta memória.
    try { if (Build.VERSION.SDK_INT >= 26) getBridge().getWebView().setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false); } catch (Exception e) { }
    // Erros do lado nativo: ficam guardados antes de a app fechar (mostram-se na próxima abertura).
    try {
      final Thread.UncaughtExceptionHandler anterior = Thread.getDefaultUncaughtExceptionHandler();
      Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
        try {
          StackTraceElement[] st = e.getStackTrace();
          guardarFechoAgora("erro nativo: " + e + (st.length > 0 ? " em " + st[0] : ""));
        } catch (Throwable x) { }
        if (anterior != null) anterior.uncaughtException(t, e);
      });
    } catch (Exception e) { }
    try {
      PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
      long versao = android.os.Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
      SharedPreferences p = getSharedPreferences("futceo", MODE_PRIVATE);
      if (p.getLong("versao_cache", -1) != versao) {
        WebView wv = getBridge().getWebView();
        wv.clearCache(true);
        p.edit().putLong("versao_cache", versao).apply();
        wv.reload();
      }
    } catch (Exception e) { /* sem consequências: fica a cache como estava */ }
    if (falhas >= FALHAS_AVISO) try { arranqueComCuidado(pref, falhas); } catch (Exception e) { }
  }
}
