package pt.futceo.jogo;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

// 16/12/2026: serviço em primeiro plano enquanto a simulação corre, para o Android não congelar a app quando o ecrã
// desliga ou o utilizador sai. Mostra uma notificação "A simular…"; pára quando a simulação pára.
// 18/12/2026 (falhas "FutCEO parou"): parar o serviço antes de ele chamar startForeground fechava a app
// (ForegroundServiceDidNotStartInTimeException). Agora parar só acontece depois de startForeground (pedido guardado
// até lá); o limite do Android 15 para serviços de sincronização (onTimeout) também o pára sem fechar a app.
public class SimulacaoService extends Service {
  private static final String CANAL = "simulacao";
  static final String PARAR = "pt.futceo.jogo.PARAR";
  /** Já em primeiro plano (startForeground feito). */
  static volatile boolean activo = false;
  /** Arranque pedido e ainda não feito. */
  static volatile boolean aArrancar = false;
  /** Pedido de paragem que chegou antes do arranque. */
  static volatile boolean pararAoArrancar = false;
  private PowerManager.WakeLock trinco;

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    try {
      NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
      if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CANAL) == null) {
        NotificationChannel c = new NotificationChannel(CANAL, "Simulação", NotificationManager.IMPORTANCE_LOW);
        c.setDescription("A carreira continua a simular com o ecrã desligado");
        nm.createNotificationChannel(c);
      }
      Intent abrir = new Intent(this, MainActivity.class);
      abrir.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
      PendingIntent pi = PendingIntent.getActivity(this, 0, abrir, PendingIntent.FLAG_IMMUTABLE);
      Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CANAL) : new Notification.Builder(this);
      Notification n = b.setContentTitle("FutCEO").setContentText("A simular a carreira…").setSmallIcon(R.mipmap.ic_launcher)
        .setOngoing(true).setContentIntent(pi).build();
      if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
      else startForeground(1, n);
    } catch (Exception e) {
      // Sem primeiro plano (o sistema recusou): pára sem fechar a app.
      aArrancar = false; activo = false; pararAoArrancar = false;
      stopSelf();
      return START_NOT_STICKY;
    }
    activo = true; aArrancar = false;
    if (pararAoArrancar || (intent != null && PARAR.equals(intent.getAction()))) { pararAoArrancar = false; parar(); return START_NOT_STICKY; }
    if (trinco == null) {
      try {
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        trinco = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "futceo:simulacao");
        trinco.acquire(6 * 60 * 60 * 1000L);
      } catch (Exception e) { trinco = null; }
    }
    return START_NOT_STICKY;
  }

  private void parar() {
    try { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true); } catch (Exception e) { }
    stopSelf();
  }

  // Android 15: fim do tempo permitido aos serviços de sincronização; parar já, senão o sistema fecha a app.
  @Override
  public void onTimeout(int startId, int tipo) { parar(); }

  @Override
  public void onTimeout(int startId) { parar(); }

  @Override
  public void onDestroy() {
    activo = false; aArrancar = false; pararAoArrancar = false;
    if (trinco != null && trinco.isHeld()) trinco.release();
    trinco = null;
    super.onDestroy();
  }

  @Override
  public IBinder onBind(Intent intent) { return null; }
}
