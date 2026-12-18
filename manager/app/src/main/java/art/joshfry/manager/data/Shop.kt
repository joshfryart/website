package art.joshfry.manager.data

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * Ties Stripe (source of truth for products, money, orders) to the GitHub repo
 * (shop.json + photos the website reads). Stripe wins on any disagreement:
 * shop.json is always rebuilt from Stripe, never edited by hand.
 */
class Shop(private val ctx: Context, val settings: Settings) {
    val stripe get() = Stripe(settings.stripeKey)
    val github get() = GitHub(settings.githubToken, settings.repo, settings.branch)

    fun imageUrl(path: String, small: Boolean = true) =
        "https://raw.githubusercontent.com/${settings.repo}/${settings.branch.ifBlank { "HEAD" }}/$path${if (small) "-s" else ""}.webp"

    private fun slug(s: String) = s.lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-').take(30).ifEmpty { "piece" }

    /** Shrinks and uploads photos. Returns repo paths without extension. */
    suspend fun uploadPhotos(name: String, uris: List<Uri>, onStep: (String) -> Unit): List<String> {
        val gh = github
        val stamp = System.currentTimeMillis() / 1000
        return uris.mapIndexed { i, u ->
            onStep("Uploading photo ${i + 1} of ${uris.size}")
            val (full, small) = Images.prepare(ctx, u)
            val path = "img/shop/${slug(name)}-$stamp-$i"
            gh.put("$path.webp", full, "Shop: photo for $name")
            gh.put("$path-s.webp", small, "Shop: thumbnail for $name")
            path
        }
    }

    private suspend fun shippingRates(): Pair<List<String>, List<String>> {
        val regions = settings.regions()
        if (regions.isEmpty()) throw ApiException(0, "No shipping region set. Add a Canada rate in Settings.")
        val ids = regions.map { r ->
            val key = "${r.name}:${r.cents}:${settings.currency}"
            settings.rateId(key).ifEmpty {
                stripe.shippingRate(r.name, r.cents, settings.currency).also { settings.setRateId(key, it) }
            }
        }
        return regions.flatMap { it.countries }.distinct() to ids
    }

    /**
     * Save a product. [old] is null for a new one. [relist] forces a fresh buy link
     * (e.g. a returned piece goes back on sale).
     */
    suspend fun save(old: Product?, edited: Product, newPhotos: List<Uri>, idem: String, relist: Boolean, onStep: (String) -> Unit): Product {
        if (edited.name.isBlank()) throw ApiException(0, "Name is required.")
        if (edited.amount < 50) throw ApiException(0, "Price must be at least $0.50.")
        if (edited.stock != null && edited.stock < 1) throw ApiException(0, "Stock must be 1 or more, or use Made to order.")
        if (edited.imgPaths.isEmpty() && newPhotos.isEmpty()) throw ApiException(0, "Add at least one photo.")
        val st = stripe
        val site = settings.siteUrl
        var p = edited.copy(imgPaths = edited.imgPaths + uploadPhotos(edited.name, newPhotos, onStep))

        var needLink = relist
        if (old == null) {
            onStep("Creating product")
            val (id, price) = st.createProduct(p, site, idem)
            p = p.copy(id = id, priceId = price, sold = 0)
            needLink = true
        } else {
            onStep("Updating product")
            st.updateProduct(p, site)
            if (p.amount != old.amount || p.currency != old.currency) {
                onStep("Changing price")
                p = p.copy(priceId = st.changePrice(p, old.priceId))
                needLink = true
            }
            if (p.stock != old.stock) needLink = true
            if (p.linkId.isEmpty()) needLink = true
            // Was hidden/archived (link switched off) and now back on sale.
            if (!old.linkActive && !old.soldOut) needLink = true
        }

        val wantLink = p.active && p.visible
        if (!wantLink) {
            onStep("Taking off sale")
            st.deactivateLink(p.linkId)
            p = p.copy(linkActive = false)
        } else if (needLink) {
            onStep("Making buy link")
            st.deactivateLink(p.linkId)
            val (countries, rates) = shippingRates()
            val (lid, url) = st.createLink(p, countries, rates)
            st.updateProduct(p, site, listOf("metadata[link_id]" to lid, "metadata[link_url]" to url))
            p = p.copy(linkId = lid, linkUrl = url, linkActive = true, sold = 0)
        }
        onStep("Publishing to website")
        publish()
        return p
    }

    suspend fun archive(p: Product) {
        stripe.deactivateLink(p.linkId)
        stripe.updateProduct(p.copy(active = false), settings.siteUrl)
        publish()
    }

    suspend fun restore(p: Product) {
        stripe.updateProduct(p.copy(active = true, visible = false), settings.siteUrl)
        publish()
    }

    /** After a shipping change, every live link needs the new rates. */
    suspend fun rebuildLinks(onStep: (String) -> Unit) {
        val st = stripe
        val (countries, rates) = shippingRates()
        val live = st.products().filter { it.active && it.visible && it.linkActive && !it.soldOut }
        live.forEachIndexed { i, p ->
            onStep("Updating ${i + 1} of ${live.size}: ${p.name}")
            // Remaining stock carries over to the new link.
            val left = p.remaining
            val q = p.copy(stock = left)
            st.deactivateLink(p.linkId)
            val (lid, url) = st.createLink(q, countries, rates)
            st.updateProduct(q, settings.siteUrl, listOf("metadata[link_id]" to lid, "metadata[link_url]" to url))
        }
        publish()
    }

    /** Rebuild shop.json from Stripe and commit it, only if listings changed. Returns true when committed. */
    suspend fun publish(products: List<Product>? = null): Boolean {
        if (settings.demo) return false
        val list = (products ?: stripe.products()).filter { it.active && it.visible && it.linkUrl.isNotEmpty() }
        val items = JSONArray()
        list.sortedWith(compareBy({ it.soldOut }, { it.design }, { it.sort }, { it.name })).forEach { p ->
            items.put(JSONObject()
                .put("id", p.id)
                .put("name", p.name)
                .put("description", p.description)
                .put("design", p.design)
                .put("materials", p.materials)
                .put("size", p.size)
                .put("price", p.amount)
                .put("currency", p.currency)
                .put("images", JSONArray(p.imgPaths))
                .put("url", if (p.soldOut) "" else p.linkUrl)
                .put("status", if (p.soldOut) "sold" else "available")
                .put("remaining", p.remaining ?: JSONObject.NULL))
        }
        val gh = github
        val current = runCatching { gh.get(settings.shopFile)?.second?.let { JSONObject(String(it)).optJSONArray("items")?.toString() } }.getOrNull()
        if (current == items.toString()) return false
        val iso = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.format(Date())
        val doc = JSONObject().put("updated", iso).put("test", settings.testMode).put("items", items)
        gh.put(settings.shopFile, doc.toString(1).toByteArray(), "Shop: update listings (${list.size})")
        return true
    }
}
