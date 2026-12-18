package art.joshfry.manager.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import java.util.concurrent.TimeUnit

class ApiException(val code: Int, message: String) : Exception(message)

object Http {
    val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .writeTimeout(120, TimeUnit.SECONDS)
        .build()

    suspend fun <T> call(req: Request, parse: (Int, String) -> T): T = withContext(Dispatchers.IO) {
        try {
            client.newCall(req).execute().use { r: Response ->
                parse(r.code, r.body?.string() ?: "")
            }
        } catch (e: java.io.IOException) {
            throw ApiException(0, "No connection: ${e.message}")
        }
    }
}
