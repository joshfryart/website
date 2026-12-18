package art.joshfry.manager.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import java.io.ByteArrayOutputStream

/** Shrinks a phone photo to web sizes the site already uses: full (max 1600px) and small (560px). */
object Images {
    private fun decode(ctx: Context, uri: Uri, maxSide: Int): Bitmap {
        val cr = ctx.contentResolver
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        cr.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, o) }
        if (o.outWidth <= 0) throw IllegalArgumentException("Not an image")
        var sample = 1
        while (maxOf(o.outWidth, o.outHeight) / (sample * 2) >= maxSide) sample *= 2
        val bmp = cr.openInputStream(uri).use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
        } ?: throw IllegalArgumentException("Could not read image")
        val rot = runCatching {
            cr.openInputStream(uri).use { ExifInterface(it!!).rotationDegrees }
        }.getOrDefault(0)
        return if (rot != 0) Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, Matrix().apply { postRotate(rot.toFloat()) }, true) else bmp
    }

    private fun scale(b: Bitmap, maxSide: Int): Bitmap {
        val m = maxOf(b.width, b.height)
        if (m <= maxSide) return b
        val f = maxSide.toFloat() / m
        return Bitmap.createScaledBitmap(b, (b.width * f).toInt(), (b.height * f).toInt(), true)
    }

    @Suppress("DEPRECATION")
    private fun webp(b: Bitmap, q: Int): ByteArray {
        val out = ByteArrayOutputStream()
        val fmt = if (android.os.Build.VERSION.SDK_INT >= 30) Bitmap.CompressFormat.WEBP_LOSSY else Bitmap.CompressFormat.WEBP
        b.compress(fmt, q, out)
        return out.toByteArray()
    }

    /** Returns (full, small) webp bytes. */
    fun prepare(ctx: Context, uri: Uri): Pair<ByteArray, ByteArray> {
        val src = decode(ctx, uri, 1600)
        return webp(scale(src, 1600), 85) to webp(scale(src, 560), 80)
    }
}
