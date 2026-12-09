package com.mumin.rehberi;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

public class PrayerWidgetProvider extends AppWidgetProvider {

    static class NextPrayerInfo {
        String name;
        String time;
        int activeIndex; // 0..5, or -1 if after Yatsi (tomorrow Imsak)
        long nextTriggerAtMillis;
    }

    static class ResolvedSchedule {
        String[] times;
        String tomorrowImsak;
        boolean isStale;
        boolean fromTodaySync;
    }

    private static String formatDateKey(Calendar cal) {
        return String.format(
            Locale.US,
            "%04d-%02d-%02d",
            cal.get(Calendar.YEAR),
            cal.get(Calendar.MONTH) + 1,
            cal.get(Calendar.DAY_OF_MONTH)
        );
    }

    private static String[] extractTimesArray(JSONObject map, String key) {
        if (map == null || key == null || !map.has(key)) {
            return null;
        }
        JSONArray arr = map.optJSONArray(key);
        if (arr == null || arr.length() < 6) {
            return null;
        }
        String[] out = new String[6];
        for (int i = 0; i < 6; i++) {
            String val = arr.optString(i, "--:--");
            if (val == null || !val.contains(":")) {
                return null;
            }
            out[i] = val;
        }
        return out;
    }

    static ResolvedSchedule resolveTodaySchedule(SharedPreferences prefs, Calendar now) {
        String todayKey = formatDateKey(now);
        Calendar tomorrow = (Calendar) now.clone();
        tomorrow.add(Calendar.DAY_OF_YEAR, 1);
        String expectedTomorrowKey = formatDateKey(tomorrow);

        String savedDateKey = prefs.getString("dateKey", "");
        String tomorrowDateKey = prefs.getString("tomorrowDateKey", "");

        ResolvedSchedule out = new ResolvedSchedule();

        String scheduleJson = prefs.getString("scheduleJson", "");
        if (scheduleJson != null && !scheduleJson.isEmpty()) {
            try {
                JSONObject scheduleMap = new JSONObject(scheduleJson);
                String[] todayTimes = extractTimesArray(scheduleMap, todayKey);
                if (todayTimes != null) {
                    out.times = todayTimes;
                    String[] tomorrowTimes = extractTimesArray(scheduleMap, expectedTomorrowKey);
                    if (tomorrowTimes != null) {
                        out.tomorrowImsak = tomorrowTimes[0];
                    } else if (expectedTomorrowKey.equals(tomorrowDateKey)) {
                        out.tomorrowImsak = prefs.getString("tomorrow_imsak", out.times[0]);
                    } else {
                        out.tomorrowImsak = out.times[0];
                    }
                    out.isStale = false;
                    out.fromTodaySync = todayKey.equals(savedDateKey);
                    return out;
                }
            } catch (Exception ignored) {
                // Fall back to single/tomorrow keys
            }
        }

        if (savedDateKey != null && !savedDateKey.isEmpty()) {
            if (todayKey.equals(savedDateKey)) {
                out.times = new String[] {
                    prefs.getString("imsak", "--:--"),
                    prefs.getString("gunes", "--:--"),
                    prefs.getString("ogle", "--:--"),
                    prefs.getString("ikindi", "--:--"),
                    prefs.getString("aksam", "--:--"),
                    prefs.getString("yatsi", "--:--")
                };
                out.tomorrowImsak = expectedTomorrowKey.equals(tomorrowDateKey)
                    ? prefs.getString("tomorrow_imsak", out.times[0])
                    : out.times[0];
                out.isStale = false;
                out.fromTodaySync = true;
                return out;
            }
            if (tomorrowDateKey != null && todayKey.equals(tomorrowDateKey)) {
                out.times = new String[] {
                    prefs.getString("tomorrow_imsak", "--:--"),
                    prefs.getString("tomorrow_gunes", "--:--"),
                    prefs.getString("tomorrow_ogle", "--:--"),
                    prefs.getString("tomorrow_ikindi", "--:--"),
                    prefs.getString("tomorrow_aksam", "--:--"),
                    prefs.getString("tomorrow_yatsi", "--:--")
                };
                out.tomorrowImsak = out.times[0];
                out.isStale = false;
                out.fromTodaySync = false;
                return out;
            }
            out.times = new String[] {"--:--", "--:--", "--:--", "--:--", "--:--", "--:--"};
            out.tomorrowImsak = "--:--";
            out.isStale = true;
            out.fromTodaySync = false;
            return out;
        }

        out.times = new String[] {
            prefs.getString("imsak", "--:--"),
            prefs.getString("gunes", "--:--"),
            prefs.getString("ogle", "--:--"),
            prefs.getString("ikindi", "--:--"),
            prefs.getString("aksam", "--:--"),
            prefs.getString("yatsi", "--:--")
        };
        out.tomorrowImsak = out.times[0];
        out.isStale = false;
        out.fromTodaySync = true;
        return out;
    }

    static NextPrayerInfo computeNextPrayer(SharedPreferences prefs) {
        String[] names = {"İmsak", "Güneş", "Öğle", "İkindi", "Akşam", "Yatsı"};
        Calendar now = Calendar.getInstance();
        ResolvedSchedule schedule = resolveTodaySchedule(prefs, now);

        if (schedule.isStale) {
            NextPrayerInfo staleInfo = new NextPrayerInfo();
            staleInfo.name = "Vakitleri Güncelle";
            staleInfo.time = "--:--";
            staleInfo.activeIndex = -1;
            staleInfo.nextTriggerAtMillis = System.currentTimeMillis() + (6L * 60L * 60L * 1000L);
            return staleInfo;
        }

        String[] times = schedule.times;
        int nowMin = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);

        for (int i = 0; i < times.length; i++) {
            String t = times[i];
            if (t != null && t.contains(":")) {
                try {
                    String[] parts = t.trim().split(":");
                    int hh = Integer.parseInt(parts[0]);
                    int mm = Integer.parseInt(parts[1]);
                    int pMin = hh * 60 + mm;
                    if (pMin > nowMin) {
                        Calendar target = (Calendar) now.clone();
                        target.set(Calendar.HOUR_OF_DAY, hh);
                        target.set(Calendar.MINUTE, mm);
                        target.set(Calendar.SECOND, 5);
                        target.set(Calendar.MILLISECOND, 0);

                        NextPrayerInfo info = new NextPrayerInfo();
                        info.name = names[i];
                        info.time = t;
                        info.activeIndex = i;
                        info.nextTriggerAtMillis = target.getTimeInMillis();
                        return info;
                    }
                } catch (Exception ignored) {
                }
            }
        }

        Calendar midnight = (Calendar) now.clone();
        midnight.add(Calendar.DAY_OF_YEAR, 1);
        midnight.set(Calendar.HOUR_OF_DAY, 0);
        midnight.set(Calendar.MINUTE, 1);
        midnight.set(Calendar.SECOND, 0);
        midnight.set(Calendar.MILLISECOND, 0);

        NextPrayerInfo info = new NextPrayerInfo();
        info.name = "Yarın İmsak";
        info.time = schedule.tomorrowImsak;
        info.activeIndex = -1;
        info.nextTriggerAtMillis = midnight.getTimeInMillis();
        return info;
    }

    static void scheduleNextWidgetRefresh(Context context, long triggerAtMillis) {
        if (triggerAtMillis <= System.currentTimeMillis()) return;
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            int[] cardIds = mgr.getAppWidgetIds(new ComponentName(context, PrayerWidgetProvider.class));
            if (cardIds != null && cardIds.length > 0) {
                Intent intent = new Intent(context, PrayerWidgetProvider.class);
                intent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
                intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, cardIds);
                PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    201,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pi);
                } else {
                    am.set(AlarmManager.RTC, triggerAtMillis, pi);
                }
            }

            int[] stripIds = mgr.getAppWidgetIds(new ComponentName(context, PrayerStripWidgetProvider.class));
            if (stripIds != null && stripIds.length > 0) {
                Intent stripIntent = new Intent(context, PrayerStripWidgetProvider.class);
                stripIntent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
                stripIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, stripIds);
                PendingIntent stripPi = PendingIntent.getBroadcast(
                    context,
                    202,
                    stripIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, stripPi);
                } else {
                    am.set(AlarmManager.RTC, triggerAtMillis, stripPi);
                }
            }
        } catch (Exception ignored) {
        }
    }

    static String resolveDisplaySubtitle(SharedPreferences prefs, ResolvedSchedule schedule, Calendar now) {
        if (schedule.isStale) {
            return "Güncellemek için dokunun";
        }
        if (schedule.fromTodaySync) {
            return prefs.getString("hijri", "Mümin Rehberi");
        }
        return new SimpleDateFormat("d MMMM EEEE", new Locale("tr", "TR")).format(now.getTime());
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(PrayerWidgetPlugin.PREFS_NAME, Context.MODE_PRIVATE);
        Calendar now = Calendar.getInstance();
        ResolvedSchedule schedule = resolveTodaySchedule(prefs, now);
        NextPrayerInfo next = computeNextPrayer(prefs);

        String location = prefs.getString("location", "İstanbul");
        String hijri = resolveDisplaySubtitle(prefs, schedule, now);
        String imsak = schedule.times[0];
        String gunes = schedule.times[1];
        String ogle = schedule.times[2];
        String ikindi = schedule.times[3];
        String aksam = schedule.times[4];
        String yatsi = schedule.times[5];

        int[] cellIds = {R.id.cell_imsak, R.id.cell_gunes, R.id.cell_ogle, R.id.cell_ikindi, R.id.cell_aksam, R.id.cell_yatsi};
        int[] lblIds = {R.id.lbl_imsak, R.id.lbl_gunes, R.id.lbl_ogle, R.id.lbl_ikindi, R.id.lbl_aksam, R.id.lbl_yatsi};
        int[] valIds = {R.id.val_imsak, R.id.val_gunes, R.id.val_ogle, R.id.val_ikindi, R.id.val_aksam, R.id.val_yatsi};

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_prayer_card);
            views.setTextViewText(R.id.widget_location, location);
            views.setTextViewText(R.id.widget_hijri, hijri);
            views.setTextViewText(R.id.widget_next_badge, next.name + " · " + next.time);

            views.setTextViewText(R.id.val_imsak, imsak);
            views.setTextViewText(R.id.val_gunes, gunes);
            views.setTextViewText(R.id.val_ogle, ogle);
            views.setTextViewText(R.id.val_ikindi, ikindi);
            views.setTextViewText(R.id.val_aksam, aksam);
            views.setTextViewText(R.id.val_yatsi, yatsi);

            for (int i = 0; i < cellIds.length; i++) {
                boolean isActive = (i == next.activeIndex);
                views.setInt(cellIds[i], "setBackgroundResource", isActive ? R.drawable.widget_cell_active_bg : 0);
                views.setTextColor(lblIds[i], isActive ? Color.parseColor("#E2F8EE") : Color.parseColor("#64748B"));
                views.setTextColor(valIds[i], isActive ? Color.WHITE : Color.parseColor("#0F172A"));
            }

            Intent openIntent = new Intent(context, MainActivity.class);
            PendingIntent pendingIntent = PendingIntent.getActivity(
                context,
                101,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

            appWidgetManager.updateAppWidget(appWidgetId, views);
        }

        scheduleNextWidgetRefresh(context, next.nextTriggerAtMillis);
    }
}
