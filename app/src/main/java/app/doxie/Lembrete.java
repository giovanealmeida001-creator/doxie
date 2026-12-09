package app.doxie;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

// Lembrete diário igual ao do PC: na hora escolhida, se ainda não estudou (ou ficou matéria para depois), mostra uma notificação.
public class Lembrete extends BroadcastReceiver {
    static final String PREF = "lembrete", CANAL = "lembrete-latido"; // canal novo: o Android não deixa trocar o som de um canal que já existe

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE); }

    // Recebe do app a mesma configuração que o PC recebe (on, hora, dias, min, dia, pendente, estudou)
    static String salva(Context c, String json) {
        try {
            JSONObject novo = new JSONObject(json), ant = new JSONObject(prefs(c).getString("l", "{}"));
            for (java.util.Iterator<String> k = novo.keys(); k.hasNext(); ) { String n = k.next(); ant.put(n, novo.get(n)); }
            if (!ant.optString("hora", "19:00").matches("\\d\\d:\\d\\d")) return "hora inválida";
            prefs(c).edit().putString("l", ant.toString()).apply();
            agenda(c);
            return "ok";
        } catch (Exception e) { return "erro: " + e.getMessage(); }
    }

    static void agenda(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, Lembrete.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        am.cancel(pi);
        JSONObject l = ler(c);
        if (!l.optBoolean("on")) return;
        String[] h = l.optString("hora", "19:00").split(":");
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, Integer.parseInt(h[0])); cal.set(Calendar.MINUTE, Integer.parseInt(h[1])); cal.set(Calendar.SECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis() + 1000) cal.add(Calendar.DAY_OF_MONTH, 1);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi); // shortcut: não exato (alarme exato pede permissão especial); pode atrasar alguns minutos
    }

    static JSONObject ler(Context c) {
        try { return new JSONObject(prefs(c).getString("l", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static String diaUTC(long t) { SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US); f.setTimeZone(TimeZone.getTimeZone("UTC")); return f.format(new Date(t)); }

    @Override
    public void onReceive(Context c, Intent i) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())) { agenda(c); return; }
        JSONObject l = ler(c);
        agenda(c); // já deixa o de amanhã marcado
        String hoje = diaUTC(System.currentTimeMillis()), ontem = diaUTC(System.currentTimeMillis() - 86400000L);
        List<String> falta = new ArrayList<>();
        JSONArray p = hoje.equals(l.optString("dia")) ? l.optJSONArray("pendente") : null;
        if (p != null) for (int k = 0; k < p.length(); k++) falta.add(p.optString(k));
        boolean estudou = hoje.equals(l.optString("estudou"));
        if (!l.optBoolean("on") || (estudou && falta.isEmpty())) return;

        String titulo, texto;
        if (estudou) {
            titulo = "Ainda falta terminar o estudo de hoje";
            texto = "Faltam: " + String.join(", ", falta) + ". Termine antes de amanhã, quando eu escolho as próximas matérias.";
        } else {
            int dias = l.optInt("dias");
            titulo = "O Doxie separou o seu estudo de hoje";
            texto = (dias > 1 && ontem.equals(l.optString("estudou")) ? "Não perca a sua sequência de " + dias + " dias! " : "")
                + "Revisão, aula, texto e conversa já estão escolhidos. São " + l.optInt("min", 40) + " min.";
        }
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.deleteNotificationChannel("lembrete"); // o antigo, sem latido
        NotificationChannel ch = new NotificationChannel(CANAL, "Lembrete diário", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setSound(Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.latido), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
        nm.createNotificationChannel(ch);
        PendingIntent abre = PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE);
        nm.notify(1, new Notification.Builder(c, CANAL).setSmallIcon(R.drawable.ic_notif).setContentTitle(titulo).setContentText(texto)
            .setStyle(new Notification.BigTextStyle().bigText(texto)).setContentIntent(abre).setAutoCancel(true).build());
    }
}
