package art.joshfry.manager.data

import org.json.JSONArray
import org.json.JSONObject

/** Fake Stripe answers for demo mode (key "demo"). Lets you try every screen without accounts. Nothing is saved. */
object Demo {
    private val now = System.currentTimeMillis() / 1000
    private val designs = listOf(
        Triple("Spiral rose", "Teal and gold", "Teal speed paint over a dark base, gold dry-brushed on the spiral."),
        Triple("Spiral rose", "Plum and bronze", "Deep plum with bronze edges."),
        Triple("Honeycomb", "Ocean blue", "Blue cells with a gold wash in the centre."),
        Triple("Honeycomb", "Plum and copper", "Purple cells, copper walls."),
        Triple("Checker", "Blue and gold", "Raised squares in gold over blue."),
        Triple("Checker", "Purple and gold", "Purple base, gold squares."),
        Triple("Sunflower", "Violet and brass", "Violet petals, brass lines."),
    )

    private fun product(i: Int): JSONObject {
        val (d, c, desc) = designs[i]
        val sold = i == 1 || i == 5
        return JSONObject()
            .put("id", "prod_demo$i").put("name", "$d, $c").put("description", desc).put("active", true)
            .put("default_price", JSONObject().put("id", "price_demo$i").put("unit_amount", if (d == "Sunflower") 4000 else 3500).put("currency", "cad"))
            .put("metadata", JSONObject().put("kind", "ONE_OFF").put("stock", "1").put("visible", if (i == 6) "false" else "true")
                .put("design", d).put("formula", if (d == "Spiral rose") "r = cos(5/3 theta) | Disc" else "").put("materials", "Polymer clay, miniature and speed paints, satin varnish")
                .put("size", "30 mm across").put("link_id", "plink_demo$i" + if (sold) "s" else "")
                .put("link_url", "https://buy.stripe.com/demo$i").put("img", ""))
    }

    private fun session(i: Int, name: String, city: String, item0: String, amt: Long, shipped: String, refunded: Long = 0, disputed: Boolean = false) =
        JSONObject().put("id", "cs_demo$i").put("created", now - i * 86400L * 2).put("amount_total", amt).put("currency", "cad")
            .put("total_details", JSONObject().put("amount_shipping", 1500).put("amount_discount", 0))
            .put("customer_details", JSONObject().put("email", name.lowercase().replace(' ', '.') + "@example.com").put("name", name))
            .put("shipping_details", JSONObject().put("name", name).put("address", JSONObject()
                .put("line1", "${12 + i * 7} Example St").put("city", city).put("state", "NB").put("postal_code", "E5K 1A1").put("country", "CA")))
            .put("line_items", JSONObject().put("data", JSONArray().put(JSONObject().put("description", item0.substringBefore(" ×")).put("quantity", 1)
                .put("price", JSONObject().put("product", "prod_demo1")))))
            .put("payment_intent", JSONObject().put("id", "pi_demo$i").put("metadata", JSONObject().put("shipped_at", shipped).put("carrier", "Canada Post"))
                .put("latest_charge", JSONObject().put("amount_refunded", refunded).put("disputed", disputed)
                    .put("balance_transaction", JSONObject().put("fee", amt * 29 / 1000 + 30).put("net", amt - (amt * 29 / 1000 + 30)))))

    private fun list(vararg items: JSONObject) = JSONObject().put("data", JSONArray(items.toList())).put("has_more", false)

    fun get(path: String, q: Params): JSONObject = when {
        path == "products" -> list(*(designs.indices).map { product(it) }.toTypedArray())
        path.startsWith("payment_links/") -> JSONObject().put("active", !path.endsWith("s"))
        path == "checkout/sessions" && q.any { it.first == "payment_link" } ->
            if (q.first { it.first == "payment_link" }.second.endsWith("s")) list(JSONObject().put("id", "cs_x")) else list()
        path == "checkout/sessions" -> list(
            session(0, "Maya Leblanc", "Saint John", "Spiral rose, Plum and bronze × 1", 5000, ""),
            session(1, "Sam Doiron", "Moncton", "Checker, Purple and gold × 1", 5000, ""),
            session(2, "Alex Kim", "Fredericton", "Honeycomb, Ocean blue × 1", 5000, "2026-12-14"),
            session(3, "Jo Martin", "Halifax", "Sunflower, Violet and brass × 1", 5500, "2026-12-10", refunded = 5500),
        )
        path == "balance" -> JSONObject()
            .put("available", JSONArray().put(JSONObject().put("amount", 9420).put("currency", "cad")))
            .put("pending", JSONArray().put(JSONObject().put("amount", 9640).put("currency", "cad")))
        path == "balance_transactions" -> list(
            *(0 until 6).map { JSONObject().put("type", "charge").put("amount", 5000).put("fee", 175).put("net", 4825) }.toTypedArray(),
            JSONObject().put("type", "refund").put("amount", -5500).put("net", -5500))
        path == "promotion_codes" -> list(
            JSONObject().put("id", "promo_1").put("code", "MARKET10").put("active", true).put("times_redeemed", 3).put("max_redemptions", JSONObject.NULL)
                .put("coupon", JSONObject().put("percent_off", 10).put("amount_off", JSONObject.NULL)),
            JSONObject().put("id", "promo_2").put("code", "FRIENDS5").put("active", false).put("times_redeemed", 5).put("max_redemptions", 5)
                .put("coupon", JSONObject().put("percent_off", JSONObject.NULL).put("amount_off", 500).put("currency", "cad")))
        else -> JSONObject()
    }

    fun post(path: String): JSONObject = JSONObject().put("id", "demo_" + System.nanoTime())
        .put("url", "https://buy.stripe.com/demo").put("default_price", "price_demo")
}
