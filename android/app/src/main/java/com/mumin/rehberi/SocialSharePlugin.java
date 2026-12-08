package com.mumin.rehberi;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.util.Base64;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.util.Arrays;
import java.util.List;

@CapacitorPlugin(name = "SocialShare")
public class SocialSharePlugin extends Plugin {

    private static final String[] INSTAGRAM_PACKAGES = {"com.instagram.android"};
    private static final String[] WHATSAPP_PACKAGES = {"com.whatsapp", "com.whatsapp.w4b"};
    private static final String[] TELEGRAM_PACKAGES = {"org.telegram.messenger", "org.thunderdog.challegram"};
    private static final String[] X_PACKAGES = {"com.twitter.android"};

    private String findInstalledPackage(PackageManager pm, String[] candidates) {
        for (String pkg : candidates) {
            try {
                pm.getPackageInfo(pkg, 0);
                return pkg;
            } catch (Exception ignored) {
            }
        }
        return null;
    }

    private void cleanupOldShareFiles(File cacheDir) {
        try {
            File[] files = cacheDir.listFiles();
            if (files == null) return;
            long cutoff = System.currentTimeMillis() - (60L * 60L * 1000L);
            for (File f : files) {
                if (f.isFile() && f.getName().startsWith("mumin_share_") && f.lastModified() < cutoff) {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                }
            }
        } catch (Exception ignored) {
        }
    }

    private Uri saveBase64PngToCache(String base64Input) throws Exception {
        String clean = base64Input.trim();
        int commaIdx = clean.indexOf(',');
        if (commaIdx != -1) {
            clean = clean.substring(commaIdx + 1);
        }
        byte[] bytes = Base64.decode(clean, Base64.DEFAULT);
        Context ctx = getContext();
        File cacheDir = ctx.getCacheDir();
        cleanupOldShareFiles(cacheDir);
        File outFile = new File(cacheDir, "mumin_share_" + System.currentTimeMillis() + ".png");
        try (FileOutputStream fos = new FileOutputStream(outFile)) {
            fos.write(bytes);
            fos.flush();
        }
        return FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", outFile);
    }

    @PluginMethod
    public void checkInstalledApps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        JSObject res = new JSObject();
        res.put("instagram", findInstalledPackage(pm, INSTAGRAM_PACKAGES) != null);
        res.put("whatsapp", findInstalledPackage(pm, WHATSAPP_PACKAGES) != null);
        res.put("telegram", findInstalledPackage(pm, TELEGRAM_PACKAGES) != null);
        res.put("x", findInstalledPackage(pm, X_PACKAGES) != null);
        call.resolve(res);
    }

    @PluginMethod
    public void shareToInstagramStory(PluginCall call) {
        String base64Png = call.getString("base64Png", "");
        String topColor = call.getString("topColor", "#0A2E23");
        String bottomColor = call.getString("bottomColor", "#09110E");

        if (base64Png == null || base64Png.isEmpty()) {
            JSObject err = new JSObject();
            err.put("launched", false);
            err.put("reason", "missing_image");
            call.resolve(err);
            return;
        }

        Context ctx = getContext();
        PackageManager pm = ctx.getPackageManager();
        String igPkg = findInstalledPackage(pm, INSTAGRAM_PACKAGES);
        if (igPkg == null) {
            JSObject res = new JSObject();
            res.put("launched", false);
            res.put("reason", "not_installed");
            call.resolve(res);
            return;
        }

        try {
            Uri contentUri = saveBase64PngToCache(base64Png);
            ctx.grantUriPermission(igPkg, contentUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent storyIntent = new Intent("com.instagram.share.ADD_TO_STORY");
            storyIntent.setDataAndType(contentUri, "image/png");
            storyIntent.putExtra("top_background_color", topColor);
            storyIntent.putExtra("bottom_background_color", bottomColor);
            storyIntent.setPackage(igPkg);
            storyIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);

            if (storyIntent.resolveActivity(pm) != null) {
                ctx.startActivity(storyIntent);
                JSObject res = new JSObject();
                res.put("launched", true);
                call.resolve(res);
                return;
            }

            // Fallback: generic Instagram SEND intent with image
            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.setType("image/png");
            sendIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
            sendIntent.setPackage(igPkg);
            sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);

            if (sendIntent.resolveActivity(pm) != null) {
                ctx.startActivity(sendIntent);
                JSObject res = new JSObject();
                res.put("launched", true);
                call.resolve(res);
                return;
            }
        } catch (Exception e) {
            JSObject res = new JSObject();
            res.put("launched", false);
            res.put("reason", "error");
            call.resolve(res);
            return;
        }

        JSObject res = new JSObject();
        res.put("launched", false);
        res.put("reason", "unresolved");
        call.resolve(res);
    }

    @PluginMethod
    public void shareToApp(PluginCall call) {
        String target = call.getString("target", "");
        String text = call.getString("text", "");
        String base64Png = call.getString("base64Png", "");

        List<String> candidates;
        if ("whatsapp".equals(target)) {
            candidates = Arrays.asList(WHATSAPP_PACKAGES);
        } else if ("telegram".equals(target)) {
            candidates = Arrays.asList(TELEGRAM_PACKAGES);
        } else if ("instagram".equals(target)) {
            candidates = Arrays.asList(INSTAGRAM_PACKAGES);
        } else if ("x".equals(target)) {
            candidates = Arrays.asList(X_PACKAGES);
        } else {
            JSObject res = new JSObject();
            res.put("launched", false);
            res.put("reason", "unknown_target");
            call.resolve(res);
            return;
        }

        Context ctx = getContext();
        PackageManager pm = ctx.getPackageManager();
        String targetPkg = findInstalledPackage(pm, candidates.toArray(new String[0]));

        if (targetPkg == null) {
            JSObject res = new JSObject();
            res.put("launched", false);
            res.put("reason", "not_installed");
            call.resolve(res);
            return;
        }

        try {
            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setPackage(targetPkg);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

            if (base64Png != null && !base64Png.isEmpty()) {
                Uri contentUri = saveBase64PngToCache(base64Png);
                ctx.grantUriPermission(targetPkg, contentUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                intent.setType("image/png");
                intent.putExtra(Intent.EXTRA_STREAM, contentUri);
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (text != null && !text.isEmpty()) {
                    intent.putExtra(Intent.EXTRA_TEXT, text);
                }
            } else {
                intent.setType("text/plain");
                intent.putExtra(Intent.EXTRA_TEXT, text != null ? text : "");
            }

            if (intent.resolveActivity(pm) != null) {
                ctx.startActivity(intent);
                JSObject res = new JSObject();
                res.put("launched", true);
                call.resolve(res);
                return;
            }
        } catch (Exception e) {
            JSObject res = new JSObject();
            res.put("launched", false);
            res.put("reason", "error");
            call.resolve(res);
            return;
        }

        JSObject res = new JSObject();
        res.put("launched", false);
        res.put("reason", "unresolved");
        call.resolve(res);
    }
}
