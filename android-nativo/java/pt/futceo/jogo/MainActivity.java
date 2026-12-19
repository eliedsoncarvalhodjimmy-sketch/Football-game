package pt.futceo.jogo;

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
    try { getBridge().getWebView().onResume(); getBridge().getWebView().resumeTimers(); } catch (Exception e) { }
  }

  @Override
  public void onDestroy() {
    try { if (SimulacaoService.activo) stopService(new android.content.Intent(this, SimulacaoService.class)); else SimulacaoService.pararAoArrancar = true; } catch (Exception e) { }
    super.onDestroy();
  }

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

  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(SimulacaoPlugin.class);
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
  }
}
