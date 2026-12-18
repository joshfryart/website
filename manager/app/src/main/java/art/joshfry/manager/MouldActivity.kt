package art.joshfry.manager

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream

/**
 * Mould maker: formula -> v5b hand-press mould. Offline page in assets/mould (source in manager/mould-src),
 * moved here from the Mærie app. Files are saved or shared through [MouldBridge]; "Draft a shop piece"
 * returns a design name, formula and preview image to the shop.
 */
class MouldActivity : ComponentActivity() {
    private lateinit var web: WebView

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = 0xFF0F2A1C.toInt()
        window.navigationBarColor = 0xFF0F2A1C.toInt()
        web = WebView(this).apply {
            setBackgroundColor(Color.rgb(0x0F, 0x2A, 0x1C))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webViewClient = WebViewClient()
            webChromeClient = WebChromeClient()
            addJavascriptInterface(MouldBridge(this@MouldActivity), "ShopMould")
        }
        web.loadUrl("file:///android_asset/mould/index.html")
        setContentView(web)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() = finish()
        })
    }

    override fun onPause() { super.onPause(); web.onPause() }
    override fun onResume() { super.onResume(); web.onResume() }
    override fun onDestroy() { web.destroy(); super.onDestroy() }

    companion object {
        const val EXTRA_NAME = "design"
        const val EXTRA_FORMULA = "formula"
        const val EXTRA_IMAGE = "image"
    }
}

/** Files come in as base64 chunks; save() copies them to Downloads/Shop moulds, share() opens the share sheet. */
class MouldBridge(private val act: ComponentActivity) {
    private val dir = File(act.cacheDir, "mould")
    private val files = mutableListOf<Pair<File, String>>()
    private var out: FileOutputStream? = null

    @JavascriptInterface fun reset() {
        out?.close(); out = null; files.clear()
        dir.listFiles()?.filter { !it.name.startsWith("draft-") }?.forEach { it.delete() }
        dir.mkdirs()
    }

    @JavascriptInterface fun begin(name: String, mime: String) {
        out?.close()
        dir.mkdirs()
        val f = File(dir, name.replace(Regex("[^A-Za-z0-9._-]"), "_"))
        files.add(f to mime); out = FileOutputStream(f)
    }

    @JavascriptInterface fun chunk(b64: String) { out?.write(Base64.decode(b64, Base64.DEFAULT)) }

    @JavascriptInterface fun end() { out?.close(); out = null }

    @JavascriptInterface fun save(): String = try {
        if (Build.VERSION.SDK_INT >= 29) {
            val cr = act.contentResolver
            for ((f, mime) in files) {
                val v = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, f.name)
                    put(MediaStore.Downloads.MIME_TYPE, if (mime == "model/stl") "application/octet-stream" else mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Shop moulds")
                }
                val uri: Uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v) ?: error("no space")
                cr.openOutputStream(uri)!!.use { o -> f.inputStream().use { it.copyTo(o) } }
            }
            "Saved ${files.size} files to Downloads › Shop moulds"
        } else {
            val d = File(act.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "Shop moulds").apply { mkdirs() }
            for ((f, _) in files) f.copyTo(File(d, f.name), overwrite = true)
            "Saved ${files.size} files to ${d.absolutePath}"
        }
    } catch (e: Exception) { "Could not save: ${e.message}" }

    @JavascriptInterface fun share(): String {
        if (files.isEmpty()) return "Nothing to share"
        val uris = ArrayList(files.map { FileProvider.getUriForFile(act, act.packageName + ".files", it.first) })
        val i = Intent(Intent.ACTION_SEND_MULTIPLE).apply {
            type = "*/*"
            putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        act.runOnUiThread { act.startActivity(Intent.createChooser(i, "Send mould files")) }
        return ""
    }

    /** Hands a design back to the shop: name, formula notes, preview PNG (base64). */
    @JavascriptInterface fun draft(name: String, formula: String, pngB64: String) {
        dir.mkdirs()
        val f = File(dir, "draft-${System.currentTimeMillis()}.png")
        f.writeBytes(Base64.decode(pngB64, Base64.DEFAULT))
        act.runOnUiThread {
            act.setResult(Activity.RESULT_OK, Intent()
                .putExtra(MouldActivity.EXTRA_NAME, name.take(80))
                .putExtra(MouldActivity.EXTRA_FORMULA, formula.take(480))
                .putExtra(MouldActivity.EXTRA_IMAGE, f.absolutePath))
            act.finish()
        }
    }
}
