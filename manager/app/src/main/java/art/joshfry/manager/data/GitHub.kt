package art.joshfry.manager.data

import android.util.Base64
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject

/** GitHub Contents API. Token: fine-grained, this repo only, Contents read+write. */
class GitHub(private val token: String, private val repo: String, private var branch: String) {
    private val api = "https://api.github.com/repos/$repo"

    private fun req(url: String) = Request.Builder().url(url)
        .header("Authorization", "Bearer $token")
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")

    private fun parse(code: Int, body: String): JSONObject {
        if (code == 404) return JSONObject().put("_404", true)
        if (code !in 200..299) {
            val m = runCatching { JSONObject(body).optString("message") }.getOrDefault("")
            val msg = when (code) {
                401 -> "GitHub token is wrong or expired."
                403 -> "GitHub token lacks write access to $repo: $m"
                409, 422 -> "CONFLICT"
                else -> "GitHub $code: $m"
            }
            throw ApiException(code, msg)
        }
        return if (body.isBlank()) JSONObject() else JSONObject(body)
    }

    private val demo = token == "demo"

    suspend fun branch(): String {
        if (demo) return "demo"
        if (branch.isBlank()) branch = Http.call(req(api).get().build(), ::parse).optString("default_branch", "main")
        return branch
    }

    fun rawUrl(path: String, br: String) = "https://raw.githubusercontent.com/$repo/$br/$path"

    /** Returns (sha, bytes) or null when the file does not exist. */
    suspend fun get(path: String): Pair<String, ByteArray>? {
        if (demo) return null
        val j = Http.call(req("$api/contents/$path?ref=${branch()}").get().build(), ::parse)
        if (j.optBoolean("_404")) return null
        val content = j.optString("content")
        val bytes = if (content.isNotEmpty()) Base64.decode(content, Base64.DEFAULT) else ByteArray(0)
        return j.getString("sha") to bytes
    }

    /** Create or replace a file. Re-reads the sha once if another device changed it meanwhile. */
    suspend fun put(path: String, data: ByteArray, message: String) {
        if (demo) return
        var attempt = 0
        while (true) {
            val sha = get(path)?.first
            val body = JSONObject()
                .put("message", message)
                .put("branch", branch())
                .put("content", Base64.encodeToString(data, Base64.NO_WRAP))
            if (sha != null) body.put("sha", sha)
            try {
                Http.call(req("$api/contents/$path").put(body.toString().toRequestBody("application/json".toMediaType())).build(), ::parse)
                return
            } catch (e: ApiException) {
                if (e.message == "CONFLICT" && attempt++ < 2) continue
                throw if (e.message == "CONFLICT") ApiException(409, "GitHub file changed during save. Try again.") else e
            }
        }
    }

    suspend fun check(): String {
        if (demo) return "demo"
        val j = Http.call(req(api).get().build(), ::parse)
        if (j.optBoolean("_404")) throw ApiException(404, "Repo $repo not found, or token can't see it.")
        val perms = j.optJSONObject("permissions")
        if (perms != null && !perms.optBoolean("push")) throw ApiException(403, "Token can read but not write $repo.")
        return "OK, branch ${branch()}"
    }
}
