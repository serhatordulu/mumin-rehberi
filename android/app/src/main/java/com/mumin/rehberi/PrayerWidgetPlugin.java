package com.mumin.rehberi;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PrayerWidget")
public class PrayerWidgetPlugin extends Plugin {
    public static final String PREFS_NAME = "MuminPrayerWidgetPrefs";

    @PluginMethod
    public void syncPrayerData(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        SharedPreferences.Editor ed = prefs.edit();

        ed.putString("location", call.getString("location", "İstanbul"));
        ed.putString("hijri", call.getString("hijri", "Mümin Rehberi"));
        ed.putString("dateKey", call.getString("dateKey", ""));
        ed.putString("imsak", call.getString("imsak", "--:--"));
        ed.putString("gunes", call.getString("gunes", "--:--"));
        ed.putString("ogle", call.getString("ogle", "--:--"));
        ed.putString("ikindi", call.getString("ikindi", "--:--"));
        ed.putString("aksam", call.getString("aksam", "--:--"));
        ed.putString("yatsi", call.getString("yatsi", "--:--"));

        String tomorrowDateKey = call.getString("tomorrowDateKey");
        if (tomorrowDateKey != null && !tomorrowDateKey.isEmpty()) {
            ed.putString("tomorrowDateKey", tomorrowDateKey);
            ed.putString("tomorrow_imsak", call.getString("tomorrow_imsak", "--:--"));
            ed.putString("tomorrow_gunes", call.getString("tomorrow_gunes", "--:--"));
            ed.putString("tomorrow_ogle", call.getString("tomorrow_ogle", "--:--"));
            ed.putString("tomorrow_ikindi", call.getString("tomorrow_ikindi", "--:--"));
            ed.putString("tomorrow_aksam", call.getString("tomorrow_aksam", "--:--"));
            ed.putString("tomorrow_yatsi", call.getString("tomorrow_yatsi", "--:--"));
        }

        String scheduleJson = call.getString("scheduleJson");
        if (scheduleJson != null && !scheduleJson.isEmpty()) {
            ed.putString("scheduleJson", scheduleJson);
        }
        ed.apply();

        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);

        int[] cardIds = mgr.getAppWidgetIds(new ComponentName(ctx, PrayerWidgetProvider.class));
        if (cardIds != null && cardIds.length > 0) {
            Intent intent = new Intent(ctx, PrayerWidgetProvider.class);
            intent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, cardIds);
            ctx.sendBroadcast(intent);
        }

        int[] stripIds = mgr.getAppWidgetIds(new ComponentName(ctx, PrayerStripWidgetProvider.class));
        if (stripIds != null && stripIds.length > 0) {
            Intent intent = new Intent(ctx, PrayerStripWidgetProvider.class);
            intent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, stripIds);
            ctx.sendBroadcast(intent);
        }

        JSObject ret = new JSObject();
        ret.put("synced", true);
        call.resolve(ret);
    }
}
