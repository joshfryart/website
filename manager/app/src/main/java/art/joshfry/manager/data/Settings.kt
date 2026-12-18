package art.joshfry.manager.data

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/** Secrets and options, kept in Android encrypted storage. Never leaves the phone. */
class Settings(ctx: Context) {
    private val prefs: SharedPreferences = EncryptedSharedPreferences.create(
        ctx,
        "manager_secure",
        MasterKey.Builder(ctx).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    private fun s(k: String, d: String) = prefs.getString(k, d) ?: d
    private fun put(k: String, v: String) = prefs.edit().putString(k, v.trim()).apply()

    var stripeKey: String get() = s("stripeKey", ""); set(v) = put("stripeKey", v)
    var githubToken: String get() = s("githubToken", ""); set(v) = put("githubToken", v)
    var repo: String get() = s("repo", "joshfryart/website"); set(v) = put("repo", v)
    /** Branch GitHub Pages serves. Empty = repo default branch. */
    var branch: String get() = s("branch", ""); set(v) = put("branch", v)
    var siteUrl: String get() = s("siteUrl", "https://www.joshfry.art").trimEnd('/'); set(v) = put("siteUrl", v)
    var currency: String get() = s("currency", "cad").lowercase(); set(v) = put("currency", v.lowercase())
    /** Buyer-paid shipping per region, in cents. Blank = don't ship there. 0 = free. */
    var shipCA: String get() = s("shipCA", "1500"); set(v) = put("shipCA", v)
    var shipUS: String get() = s("shipUS", ""); set(v) = put("shipUS", v)
    var shipIntl: String get() = s("shipIntl", ""); set(v) = put("shipIntl", v)
    /** Cached Stripe shipping-rate ids, keyed "region:amount:currency". */
    fun rateId(key: String): String = s("rate_$key", "")
    fun setRateId(key: String, id: String) = put("rate_$key", id)
    var biometric: Boolean get() = prefs.getBoolean("biometric", false); set(v) = prefs.edit().putBoolean("biometric", v).apply()

    fun regions(): List<Region> = buildList {
        parseMoney(shipCA)?.let { add(Region("Canada", listOf("CA"), it)) }
        parseMoney(shipUS)?.let { add(Region("United States", listOf("US"), it)) }
        parseMoney(shipIntl)?.let { add(Region("International", INTL, it)) }
    }

    val demo get() = stripeKey == "demo"
    val testMode get() = stripeKey.contains("_test_") || demo
    /** Test-mode products go to a file the site never reads, so test items never show to buyers. */
    val shopFile get() = if (testMode) "shop-test.json" else "shop.json"
    val ready get() = stripeKey.isNotBlank() && githubToken.isNotBlank() && repo.contains('/')
}
