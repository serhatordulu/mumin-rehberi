package com.mumin.rehberi;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class PrayerStripWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(PrayerWidgetPlugin.PREFS_NAME, Context.MODE_PRIVATE);
        PrayerWidgetProvider.NextPrayerInfo next = PrayerWidgetProvider.computeNextPrayer(prefs);

        String location = prefs.getString("location", "İstanbul");
        String hijri = prefs.getString("hijri", "Sıradaki Vakit");

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_prayer_strip);
            views.setTextViewText(R.id.strip_location, location);
            views.setTextViewText(R.id.strip_sub, next.name + " · " + hijri);
            views.setTextViewText(R.id.strip_next_time, next.time);

            Intent openIntent = new Intent(context, MainActivity.class);
            PendingIntent pendingIntent = PendingIntent.getActivity(
                context,
                102,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            views.setOnClickPendingIntent(R.id.strip_root, pendingIntent);

            appWidgetManager.updateAppWidget(appWidgetId, views);
        }

        PrayerWidgetProvider.scheduleNextWidgetRefresh(context, next.nextTriggerAtMillis);
    }
}
