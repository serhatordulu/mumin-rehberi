package com.mumin.rehberi;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.ActivityCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "AppSettings",
    permissions = {
        @Permission(strings = { Manifest.permission.ACCESS_FINE_LOCATION }, alias = "location"),
        @Permission(strings = { Manifest.permission.ACCESS_COARSE_LOCATION }, alias = "coarseLocation")
    }
)
public class AppSettingsPlugin extends Plugin {

    private boolean launchIntent(Intent intent) {
        try {
            Activity activity = getActivity();
            if (activity != null) {
                activity.startActivity(intent);
                return true;
            }
            Context ctx = getContext();
            if (ctx != null) {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
                return true;
            }
        } catch (Exception ignored) {
        }
        return false;
    }

    private Intent createAppDetailsIntent() {
        String pkg = getContext().getPackageName();
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        intent.setData(Uri.fromParts("package", pkg, null));
        return intent;
    }

    private boolean isLocationServicesEnabled() {
        try {
            Context ctx = getContext();
            if (ctx == null) return true;
            LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
            if (lm == null) return true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return lm.isLocationEnabled();
            }
            return lm.isProviderEnabled(LocationManager.GPS_PROVIDER)
                || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
        } catch (Exception ignored) {
            return true;
        }
    }

    private JSObject buildLocationPermissionPayload() {
        Context ctx = getContext();
        boolean fine = ctx != null &&
            ActivityCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean coarse = ctx != null &&
            ActivityCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;

        String status;
        if (fine || coarse) {
            status = "granted";
        } else {
            PermissionState fineState = getPermissionState("location");
            PermissionState coarseState = getPermissionState("coarseLocation");
            if (fineState == PermissionState.DENIED && coarseState == PermissionState.DENIED) {
                status = "denied";
            } else {
                status = "prompt";
            }
        }

        JSObject ret = new JSObject();
        ret.put("status", status);
        ret.put("fine", fine);
        ret.put("coarse", coarse);
        ret.put("servicesEnabled", isLocationServicesEnabled());
        return ret;
    }

    @PluginMethod
    public void checkLocationPermission(PluginCall call) {
        call.resolve(buildLocationPermissionPayload());
    }

    @PluginMethod
    public void requestLocationPermission(PluginCall call) {
        JSObject current = buildLocationPermissionPayload();
        if ("granted".equals(current.getString("status"))) {
            call.resolve(current);
            return;
        }
        requestPermissionForAliases(new String[] { "location", "coarseLocation" }, call, "locationPermsCallback");
    }

    @PermissionCallback
    private void locationPermsCallback(PluginCall call) {
        if (call == null) return;
        call.resolve(buildLocationPermissionPayload());
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        String pkg = getContext().getPackageName();
        boolean opened = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
            opened = launchIntent(intent);
        }
        if (!opened) {
            opened = launchIntent(createAppDetailsIntent());
        }
        JSObject ret = new JSObject();
        ret.put("opened", opened);
        call.resolve(ret);
    }

    @PluginMethod
    public void openAppPermissionsSettings(PluginCall call) {
        boolean opened = launchIntent(createAppDetailsIntent());
        JSObject ret = new JSObject();
        ret.put("opened", opened);
        call.resolve(ret);
    }

    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        boolean opened = launchIntent(intent);
        if (!opened) {
            opened = launchIntent(createAppDetailsIntent());
        }
        JSObject ret = new JSObject();
        ret.put("opened", opened);
        call.resolve(ret);
    }
}
