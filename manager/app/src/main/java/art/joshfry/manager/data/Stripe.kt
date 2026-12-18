package art.joshfry.manager.data

import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import okhttp3.FormBody
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject

typealias Params = List<Pair<String, String>>

/** Thin Stripe REST client. Uses a restricted key; see README for permissions. */
class Stripe(private val key: String) {
    private val base = "https://api.stripe.com/v1/"

    private fun req(path: String) = Request.Builder()
        .header("Authorization", "Bearer $key")
        .header("Stripe-Version", "2024-06-20")

    private fun parse(code: Int, body: String): JSONObject {
        val j = try { JSONObject(body) } catch (e: Exception) { throw ApiException(code, "Stripe: bad reply ($code)") }
        if (code !in 200..299) {
            val err = j.optJSONObject("error")
            var msg = err?.optString("message") ?: "Stripe error $code"
            if (code == 401) msg = "Stripe key is wrong or revoked."
            if (code == 403) msg = "Stripe key lacks permission: $msg"
            throw ApiException(code, msg)
        }
        return j
    }

    private val demo = key == "demo"

    suspend fun get(path: String, q: Params = emptyList()): JSONObject {
        if (demo) return Demo.get(path, q)
        val u = (base + path).toHttpUrl().newBuilder()
        q.forEach { (k, v) -> u.addQueryParameter(k, v) }
        return Http.call(req(path).url(u.build()).get().build(), ::parse)
    }

    suspend fun post(path: String, p: Params, idem: String? = null): JSONObject {
        if (demo) return Demo.post(path)
        val f = FormBody.Builder()
        p.forEach { (k, v) -> f.add(k, v) }
        val r = req(path).url(base + path).post(f.build())
        if (idem != null) r.header("Idempotency-Key", idem)
        return Http.call(r.build(), ::parse)
    }

    /** Fetch every page of a list endpoint (capped). */
    suspend fun all(path: String, q: Params, maxPages: Int = 10): List<JSONObject> {
        val out = mutableListOf<JSONObject>()
        var after: String? = null
        repeat(maxPages) {
            val page = get(path, q + ("limit" to "100") + (after?.let { listOf("starting_after" to it) } ?: emptyList()))
            val data = page.getJSONArray("data")
            for (i in 0 until data.length()) out += data.getJSONObject(i)
            if (!page.optBoolean("has_more") || data.length() == 0) return out
            after = data.getJSONObject(data.length() - 1).getString("id")
        }
        return out
    }

    suspend fun account(): JSONObject = get("balance")

    // ---------- products ----------

    suspend fun products(): List<Product> = coroutineScope {
        val raw = all("products", listOf("expand[]" to "data.default_price"))
        raw.map { p -> async { toProduct(p) } }.awaitAll().sortedWith(compareBy({ !it.active }, { it.sort }, { it.name }))
    }

    private suspend fun toProduct(p: JSONObject): Product {
        val m = p.optJSONObject("metadata") ?: JSONObject()
        val price = p.optJSONObject("default_price")
        val linkId = m.optString("link_id")
        var linkActive = false
        var sold = 0
        if (linkId.isNotEmpty()) {
            linkActive = try { get("payment_links/$linkId").optBoolean("active") } catch (e: ApiException) { false }
            sold = soldOnLink(linkId)
        }
        return Product(
            id = p.getString("id"),
            name = p.optString("name"),
            description = p.optString("description").takeUnless { it == "null" } ?: "",
            active = p.optBoolean("active"),
            imgPaths = m.optString("img").split(',').filter { it.isNotBlank() },
            kind = runCatching { Kind.valueOf(m.optString("kind")) }.getOrDefault(Kind.ONE_OFF),
            stock = m.optString("stock").toIntOrNull(),
            visible = m.optString("visible", "true") != "false",
            sort = m.optString("sort").toIntOrNull() ?: 0,
            priceId = price?.optString("id") ?: "",
            amount = price?.optLong("unit_amount") ?: 0,
            currency = price?.optString("currency") ?: "cad",
            linkId = linkId,
            linkUrl = m.optString("link_url"),
            linkActive = linkActive,
            sold = sold,
            tags = m.optString("tags"),
            materials = m.optString("materials"),
            size = m.optString("size"),
            design = m.optString("design"),
            formula = m.optString("formula"),
        )
    }

    suspend fun soldOnLink(linkId: String): Int =
        all("checkout/sessions", listOf("payment_link" to linkId, "status" to "complete"), 5).size

    private fun meta(p: Product, extra: Params = emptyList()): Params = listOf(
        "metadata[img]" to p.imgPaths.joinToString(","),
        "metadata[kind]" to p.kind.name,
        "metadata[stock]" to (p.stock?.toString() ?: ""),
        "metadata[visible]" to p.visible.toString(),
        "metadata[sort]" to p.sort.toString(),
        "metadata[tags]" to p.tags.take(500),
        "metadata[materials]" to p.materials.take(500),
        "metadata[size]" to p.size.take(500),
        "metadata[design]" to p.design.take(500),
        "metadata[formula]" to p.formula.take(500),
    ) + extra

    private fun images(p: Product, site: String): Params =
        p.imgPaths.take(8).mapIndexed { i, s -> "images[$i]" to "$site/$s.webp" }

    /** Returns (productId, priceId). */
    suspend fun createProduct(p: Product, site: String, idem: String): Pair<String, String> {
        val r = post("products", listOf(
            "name" to p.name,
            "description" to p.description.ifBlank { p.name },
            "default_price_data[currency]" to p.currency,
            "default_price_data[unit_amount]" to p.amount.toString(),
        ) + images(p, site) + meta(p), idem)
        return r.getString("id") to r.optString("default_price")
    }

    suspend fun updateProduct(p: Product, site: String, extra: Params = emptyList()) {
        post("products/${p.id}", listOf(
            "name" to p.name,
            "description" to p.description.ifBlank { p.name },
            "active" to p.active.toString(),
        ) + images(p, site).ifEmpty { listOf("images" to "") } + meta(p, extra))
    }

    /** Prices are immutable in Stripe: make a new one, point the product at it, retire the old. */
    suspend fun changePrice(p: Product, oldPriceId: String): String {
        val np = post("prices", listOf("product" to p.id, "currency" to p.currency, "unit_amount" to p.amount.toString()))
        val id = np.getString("id")
        post("products/${p.id}", listOf("default_price" to id))
        if (oldPriceId.isNotEmpty()) runCatching { post("prices/$oldPriceId", listOf("active" to "false")) }
        return id
    }

    suspend fun shippingRate(label: String, cents: Long, currency: String): String {
        val r = post("shipping_rates", listOf(
            "display_name" to (if (cents == 0L) "$label (free)" else label),
            "type" to "fixed_amount",
            "fixed_amount[amount]" to cents.toString(),
            "fixed_amount[currency]" to currency,
        ))
        return r.getString("id")
    }

    /** One buyer = one unit. Limit on completed checkouts stops overselling. */
    suspend fun createLink(p: Product, countries: List<String>, rateIds: List<String>): Pair<String, String> {
        val q = mutableListOf(
            "line_items[0][price]" to p.priceId,
            "line_items[0][quantity]" to "1",
            "allow_promotion_codes" to "true",
            "metadata[product]" to p.id,
            "phone_number_collection[enabled]" to "false",
        )
        countries.forEachIndexed { i, c -> q += "shipping_address_collection[allowed_countries][$i]" to c }
        rateIds.forEachIndexed { i, r -> q += "shipping_options[$i][shipping_rate]" to r }
        p.stock?.let { q += "restrictions[completed_sessions][limit]" to it.toString() }
        val r = post("payment_links", q)
        return r.getString("id") to r.getString("url")
    }

    suspend fun deactivateLink(id: String) {
        if (id.isNotEmpty()) runCatching { post("payment_links/$id", listOf("active" to "false")) }
    }

    // ---------- orders ----------

    suspend fun orders(after: String?): Pair<List<Order>, Boolean> {
        val q = mutableListOf(
            "status" to "complete", "limit" to "30",
            "expand[]" to "data.line_items",
            "expand[]" to "data.payment_intent.latest_charge.balance_transaction",
        )
        if (after != null) q += "starting_after" to after
        val page = get("checkout/sessions", q)
        val d = page.getJSONArray("data")
        val list = (0 until d.length()).map { toOrder(d.getJSONObject(it)) }
        return list to page.optBoolean("has_more")
    }

    private fun toOrder(s: JSONObject): Order {
        val pi = s.optJSONObject("payment_intent")
        val pm = pi?.optJSONObject("metadata") ?: JSONObject()
        val ch = pi?.optJSONObject("latest_charge")
        val bt = ch?.optJSONObject("balance_transaction")
        val cd = s.optJSONObject("customer_details")
        val sd = s.optJSONObject("shipping_details")
        val a = sd?.optJSONObject("address") ?: cd?.optJSONObject("address")
        val addr = a?.let {
            listOf("line1", "line2", "city", "state", "postal_code", "country")
                .map { k -> it.optString(k).takeUnless { v -> v == "null" } ?: "" }
                .filter { v -> v.isNotBlank() }.joinToString(", ")
        } ?: ""
        val li = s.optJSONObject("line_items")?.optJSONArray("data") ?: JSONArray()
        val items = (0 until li.length()).map { li.getJSONObject(it).let { x -> "${x.optString("description")} × ${x.optInt("quantity", 1)}" } }
        val pids = (0 until li.length()).mapNotNull { li.getJSONObject(it).optJSONObject("price")?.optString("product") }
        val td = s.optJSONObject("total_details")
        fun str(o: JSONObject?, k: String) = o?.optString(k)?.takeUnless { it == "null" } ?: ""
        return Order(
            id = s.getString("id"),
            created = s.optLong("created"),
            amountTotal = s.optLong("amount_total"),
            shippingCost = td?.optLong("amount_shipping") ?: 0,
            shippingRate = s.optJSONObject("shipping_cost")?.optString("shipping_rate") ?: "",
            country = a?.optString("country") ?: "",
            discount = td?.optLong("amount_discount") ?: 0,
            currency = s.optString("currency"),
            email = str(cd, "email"),
            name = str(sd, "name").ifEmpty { str(cd, "name") },
            phone = str(cd, "phone"),
            address = addr,
            items = items,
            productIds = pids,
            paymentIntent = pi?.optString("id") ?: "",
            shippedAt = str(pm, "shipped_at"),
            tracking = str(pm, "tracking"),
            carrier = str(pm, "carrier"),
            note = str(pm, "note"),
            refunded = ch?.optLong("amount_refunded") ?: 0,
            disputed = ch?.optBoolean("disputed") ?: false,
            fee = bt?.optLong("fee"),
            net = bt?.optLong("net"),
        )
    }

    suspend fun setOrderMeta(pi: String, kv: Params) {
        post("payment_intents/$pi", kv.map { (k, v) -> "metadata[$k]" to v })
    }

    suspend fun refund(pi: String, cents: Long?, idem: String) {
        val p = mutableListOf("payment_intent" to pi, "reason" to "requested_by_customer")
        if (cents != null) p += "amount" to cents.toString()
        post("refunds", p, idem)
    }

    // ---------- money ----------

    suspend fun stats(): Stats {
        val bal = get("balance")
        fun sum(k: String): Pair<Long, String> {
            val a = bal.optJSONArray(k) ?: return 0L to "cad"
            var t = 0L; var c = "cad"
            for (i in 0 until a.length()) { t += a.getJSONObject(i).optLong("amount"); c = a.getJSONObject(i).optString("currency") }
            return t to c
        }
        val (av, cur) = sum("available")
        val (pe, _) = sum("pending")
        val since = System.currentTimeMillis() / 1000 - 30L * 86400
        val tx = all("balance_transactions", listOf("created[gte]" to since.toString()), 5)
        var gross = 0L; var fees = 0L; var net = 0L; var refunds = 0L; var n = 0
        for (t in tx) {
            when (t.optString("type")) {
                "charge", "payment" -> { gross += t.optLong("amount"); fees += t.optLong("fee"); net += t.optLong("net"); n++ }
                "refund", "payment_refund" -> { refunds += -t.optLong("amount"); net += t.optLong("net") }
                "adjustment" -> net += t.optLong("net")
            }
        }
        return Stats(av, pe, cur, gross, fees, net, refunds, n)
    }

    // ---------- discounts ----------

    suspend fun promos(): List<Promo> = all("promotion_codes", emptyList(), 3).map { p ->
        val c = p.getJSONObject("coupon")
        val desc = if (!c.isNull("percent_off")) "${c.optDouble("percent_off").toInt()}% off"
        else money(c.optLong("amount_off"), c.optString("currency")) + " off"
        Promo(p.getString("id"), p.optString("code"), p.optBoolean("active"), desc,
            p.optInt("times_redeemed"), if (p.isNull("max_redemptions")) null else p.optInt("max_redemptions"))
    }

    suspend fun createPromo(code: String, percent: Int?, amountOff: Long?, currency: String, max: Int?) {
        val cq = mutableListOf("duration" to "once", "name" to code)
        if (percent != null) cq += "percent_off" to percent.toString()
        else { cq += "amount_off" to amountOff.toString(); cq += "currency" to currency }
        val coupon = post("coupons", cq).getString("id")
        val pq = mutableListOf("coupon" to coupon, "code" to code.uppercase())
        if (max != null) pq += "max_redemptions" to max.toString()
        post("promotion_codes", pq)
    }

    suspend fun setPromoActive(id: String, on: Boolean) { post("promotion_codes/$id", listOf("active" to on.toString())) }
}
