package art.joshfry.manager.data

enum class Kind(val label: String) { ONE_OFF("One of a kind"), BATCH("Several identical, stock count"), MADE_TO_ORDER("Made to order") }

/** A shipping region the shop serves. */
data class Region(val name: String, val countries: List<String>, val cents: Long)

/** Countries Stripe Checkout accepts for "International" (excludes CA, US). Kept short and mainstream on purpose. */
val INTL = listOf("GB","IE","FR","DE","NL","BE","LU","ES","PT","IT","AT","CH","DK","SE","NO","FI","IS","PL","CZ","AU","NZ","JP","KR","SG","HK","MX")

data class Product(
    val id: String = "",
    val name: String = "",
    val description: String = "",
    val active: Boolean = true,
    /** Repo paths without extension, e.g. img/shop/moth-1712-0 (site adds .webp / -s.webp). */
    val imgPaths: List<String> = emptyList(),
    val kind: Kind = Kind.ONE_OFF,
    /** Units for sale on the current link. null = no limit (made to order). */
    val stock: Int? = 1,
    val visible: Boolean = true,
    val sort: Int = 0,
    val priceId: String = "",
    val amount: Long = 0,
    val currency: String = "cad",
    val linkId: String = "",
    val linkUrl: String = "",
    val linkActive: Boolean = false,
    /** Completed checkouts on the current link. */
    val sold: Int = 0,
    val tags: String = "",
    val materials: String = "",
    val size: String = "",
    /** Mould design, e.g. "Spiral rose". Groups pieces in the shop. */
    val design: String = "",
    /** Mould formula notes from the mould maker. Kept in Stripe metadata, not shown on the site. */
    val formula: String = "",
) {
    val remaining: Int? get() = stock?.let { (it - sold).coerceAtLeast(0) }
    val soldOut: Boolean get() = remaining == 0 || (linkId.isNotEmpty() && !linkActive && stock != null && sold > 0)
    val oversold: Boolean get() = stock != null && sold > stock
    val status: String get() = when {
        !active -> "Archived"
        soldOut -> "Sold out"
        !visible -> "Hidden"
        linkId.isEmpty() || !linkActive -> "Not for sale"
        else -> "For sale"
    }
}

data class Order(
    val id: String,
    val created: Long,
    val amountTotal: Long,
    val shippingCost: Long,
    val shippingRate: String,
    val country: String,
    val discount: Long,
    val currency: String,
    val email: String,
    val name: String,
    val phone: String,
    val address: String,
    val items: List<String>,
    val productIds: List<String>,
    val paymentIntent: String,
    val shippedAt: String,
    val tracking: String,
    val carrier: String,
    val note: String,
    val refunded: Long,
    val disputed: Boolean,
    val fee: Long?,
    val net: Long?,
) {
    val fullyRefunded get() = refunded >= amountTotal && amountTotal > 0
    val status get() = when {
        disputed -> "Disputed"
        fullyRefunded -> "Refunded"
        shippedAt.isNotEmpty() -> "Shipped"
        refunded > 0 -> "Part refunded, to ship"
        else -> "To ship"
    }
}

data class Promo(val id: String, val code: String, val active: Boolean, val desc: String, val used: Int, val max: Int?)

data class Stats(
    val available: Long, val pending: Long, val currency: String,
    val gross30: Long, val fees30: Long, val net30: Long, val refunds30: Long, val count30: Int,
)

fun money(cents: Long, cur: String): String {
    val sign = if (cents < 0) "-" else ""
    val a = kotlin.math.abs(cents)
    return "$sign$" + "%d.%02d".format(a / 100, a % 100) + " " + cur.uppercase()
}

fun parseMoney(s: String): Long? {
    val t = s.trim().replace("$", "").replace(",", "")
    if (t.isEmpty()) return null
    val d = t.toBigDecimalOrNull() ?: return null
    if (d.signum() < 0) return null
    return d.movePointRight(2).setScale(0, java.math.RoundingMode.HALF_UP).toLong()
}
