package pt.futceo.jogo;

import android.content.Intent;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Ponte JS → serviço da simulação (Capacitor.Plugins.Simulacao.iniciar / parar). 18/12/2026: nunca pára um serviço
// que ainda não chegou a primeiro plano (isso fechava a app); o pedido fica para quando arrancar.
@CapacitorPlugin(name = "Simulacao")
public class SimulacaoPlugin extends Plugin {
  @PluginMethod
  public void iniciar(PluginCall call) {
    try {
      SimulacaoService.pararAoArrancar = false;
      if (!SimulacaoService.activo && !SimulacaoService.aArrancar) {
        SimulacaoService.aArrancar = true;
        Intent i = new Intent(getContext(), SimulacaoService.class);
        if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(i); else getContext().startService(i);
      }
      call.resolve();
    } catch (Exception e) { SimulacaoService.aArrancar = false; call.reject(e.getMessage()); }
  }

  /** 19/12/2026: motivo do último fecho da página ou da app (guardado pelo lado nativo); lê-se uma vez. */
  @PluginMethod
  public void ultimoFecho(PluginCall call) {
    JSObject r = new JSObject();
    try {
      android.content.SharedPreferences p = getContext().getSharedPreferences("futceo", android.content.Context.MODE_PRIVATE);
      String t = p.getString("ultimo_fecho", null);
      if (t != null) { r.put("texto", t); p.edit().remove("ultimo_fecho").apply(); }
    } catch (Exception e) { }
    call.resolve(r);
  }

  /** 29/12/2026: a página abriu bem (chamado uns segundos depois de estar pronta). */
  @PluginMethod
  public void arranqueOk(PluginCall call) {
    try { getContext().getSharedPreferences("futceo", android.content.Context.MODE_PRIVATE).edit().putInt("arranques_falhados", 0).apply(); } catch (Exception e) { }
    call.resolve();
  }

  @PluginMethod
  public void parar(PluginCall call) {
    try {
      if (SimulacaoService.aArrancar && !SimulacaoService.activo) SimulacaoService.pararAoArrancar = true;
      else if (SimulacaoService.activo) getContext().stopService(new Intent(getContext(), SimulacaoService.class));
    } catch (Exception e) { }
    call.resolve();
  }
}
