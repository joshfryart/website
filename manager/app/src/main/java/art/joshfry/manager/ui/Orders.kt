package art.joshfry.manager.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import art.joshfry.manager.data.*
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

@Composable
fun OrdersScreen(shop: Shop, bus: Bus, go: (Screen) -> Unit) {
    val w = remember { Work() }
    val scope = rememberCoroutineScope()
    val orders = remember { mutableStateListOf<Order>() }
    var more by remember { mutableStateOf(false) }
    var filter by remember { mutableStateOf("To ship") }
    var query by remember { mutableStateOf("") }
    fun load(reset: Boolean) = w.run(scope, "Loading orders") {
        val (list, hasMore) = shop.stripe.orders(if (reset) null else orders.lastOrNull()?.id)
        if (reset) orders.clear()
        orders.addAll(list); more = hasMore
    }
    LaunchedEffect(bus.version) { load(true) }

    Column {
        WorkBar(w)
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("To ship", "Shipped", "Refunded", "Disputed", "All").forEach { f ->
                FilterChip(selected = filter == f, onClick = { filter = f }, label = { Text(f) })
            }
            IconButton(onClick = { load(true) }) { Icon(Icons.Default.Refresh, "Reload") }
        }
        OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth().padding(horizontal = 8.dp),
            placeholder = { Text("Search buyer, email, item") }, singleLine = true)
        val shown = orders.filter {
            when (filter) {
                "To ship" -> it.status.endsWith("to ship", true) || it.status == "To ship"
                "Shipped" -> it.status == "Shipped"
                "Refunded" -> it.refunded > 0
                "Disputed" -> it.disputed
                else -> true
            }
        }.filter { q -> query.isBlank() || listOf(q.name, q.email, q.items.joinToString()).any { it.contains(query, true) } }
        if (shown.isEmpty() && w.busy == null) Text(if (filter == "To ship") "Nothing to ship." else "No orders.", Modifier.padding(16.dp))
        LazyColumn {
            items(shown, key = { it.id }) { o ->
                Column(Modifier.fillMaxWidth().clickable { go(Screen.OrderDetail(o)) }.padding(12.dp)) {
                    Row {
                        Text(o.name.ifBlank { o.email }, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall)
                        Text(money(o.amountTotal, o.currency))
                    }
                    Text(o.items.joinToString(), style = MaterialTheme.typography.bodySmall)
                    Row {
                        Text(date(o.created), Modifier.weight(1f), style = MaterialTheme.typography.bodySmall)
                        Text(o.status, color = if (o.disputed) MaterialTheme.colorScheme.error else Sun)
                    }
                }
                HorizontalDivider()
            }
            if (more) item { TextButton(onClick = { load(false) }, modifier = Modifier.fillMaxWidth()) { Text("Load older") } }
        }
    }
}

@Composable
fun OrderDetailScreen(shop: Shop, bus: Bus, start: Order, back: () -> Unit) {
    val ctx = LocalContext.current
    val w = remember { Work() }
    val scope = rememberCoroutineScope()
    var o by remember { mutableStateOf(start) }
    var carrier by remember { mutableStateOf(o.carrier.ifBlank { "Canada Post" }) }
    var tracking by remember { mutableStateOf(o.tracking) }
    var note by remember { mutableStateOf(o.note) }
    var refundAmt by remember { mutableStateOf("") }
    var ask by remember { mutableStateOf<String?>(null) }
    val idem = remember { UUID.randomUUID().toString() }
    val left = o.amountTotal - o.refunded

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(12.dp)) {
        WorkBar(w)
        Text(o.status, style = MaterialTheme.typography.headlineSmall, color = Sun)
        Text(date(o.created))
        if (o.disputed) Text("Buyer disputed this charge. Respond in the Stripe dashboard before the deadline or you lose the money and a fee.",
            color = MaterialTheme.colorScheme.error)
        val allowed = shop.settings.regions().firstOrNull { o.country in it.countries }
        if (o.country.isNotEmpty() && allowed != null && o.shippingCost < allowed.cents)
            Text("Buyer paid less shipping than the ${allowed.name} rate (picked a cheaper region). Contact them or refund.",
                color = MaterialTheme.colorScheme.error)

        Section("Items")
        o.items.forEach { Text(it) }
        Text("Total ${money(o.amountTotal, o.currency)}  (shipping ${money(o.shippingCost, o.currency)}" +
            (if (o.discount > 0) ", discount -${money(o.discount, o.currency)}" else "") + ")")
        o.fee?.let { fee -> Text("Stripe fee ${money(fee, o.currency)} · you get ${money(o.net ?: 0, o.currency)}") }
        if (o.refunded > 0) Text("Refunded ${money(o.refunded, o.currency)}")

        Section("Ship to")
        Text(o.name); Text(o.address); Text(o.email); if (o.phone.isNotBlank()) Text(o.phone)
        Row {
            TextButton(onClick = { copy(ctx, "${o.name}\n${o.address.replace(", ", "\n")}") }) { Text("Copy address") }
            TextButton(onClick = { ctx.startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:${o.email}"))) }) { Text("Email buyer") }
        }

        Section("Shipping")
        if (o.shippedAt.isNotEmpty()) Text("Shipped ${o.shippedAt}")
        OutlinedTextField(carrier, { carrier = it }, Modifier.fillMaxWidth(), label = { Text("Carrier") }, singleLine = true)
        OutlinedTextField(tracking, { tracking = it }, Modifier.fillMaxWidth(), label = { Text("Tracking number (optional)") }, singleLine = true)
        OutlinedTextField(note, { note = it }, Modifier.fillMaxWidth(), label = { Text("Private note") })
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = {
                w.run(scope, "Saving") {
                    val now = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
                    val at = o.shippedAt.ifEmpty { now }
                    shop.stripe.setOrderMeta(o.paymentIntent, listOf("shipped_at" to at, "carrier" to carrier, "tracking" to tracking, "note" to note))
                    o = o.copy(shippedAt = at, carrier = carrier, tracking = tracking, note = note); bus.changed()
                    w.info = "Marked shipped."
                }
            }, enabled = o.paymentIntent.isNotEmpty()) { Text(if (o.shippedAt.isEmpty()) "Mark shipped" else "Save") }
            if (o.shippedAt.isNotEmpty()) OutlinedButton(onClick = {
                w.run(scope, "Saving") {
                    shop.stripe.setOrderMeta(o.paymentIntent, listOf("shipped_at" to ""))
                    o = o.copy(shippedAt = ""); bus.changed()
                }
            }) { Text("Undo shipped") }
        }
        if (o.shippedAt.isNotEmpty() || tracking.isNotBlank()) TextButton(onClick = {
            val t = tracking.trim()
            val body = "Hi ${o.name.substringBefore(' ')},\n\nYour pendant is on its way with $carrier." +
                (if (t.isNotEmpty()) "\nTracking: $t\nhttps://www.canadapost-postescanada.ca/track-reperage/en#/search?searchFor=$t" else "") +
                "\n\nThank you!\nJosh"
            ctx.startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:${o.email}"))
                .putExtra(Intent.EXTRA_SUBJECT, "Your order has shipped").putExtra(Intent.EXTRA_TEXT, body))
        }) { Text("Email shipping notice") }

        Section("Refund")
        if (left <= 0) Text("Fully refunded.")
        else {
            Text("Refunds go back to the buyer's card in 5 to 10 days. Stripe keeps its original fee.", style = MaterialTheme.typography.bodySmall)
            OutlinedTextField(refundAmt, { refundAmt = it }, label = { Text("Amount (blank = all ${money(left, o.currency)})") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), singleLine = true)
            OutlinedButton(onClick = {
                val c = if (refundAmt.isBlank()) left else parseMoney(refundAmt)
                if (c == null || c <= 0 || c > left) w.error = "Refund must be between $0.01 and ${money(left, o.currency)}."
                else ask = "refund"
            }) { Text("Refund", color = MaterialTheme.colorScheme.error) }
        }
        TextButton(onClick = {
            val mode = if (shop.settings.testMode) "test/" else ""
            ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://dashboard.stripe.com/${mode}payments/${o.paymentIntent}")))
        }) { Text("Open in Stripe dashboard") }
        Spacer(Modifier.height(60.dp))
    }

    if (ask == "refund") {
        val cents = if (refundAmt.isBlank()) null else parseMoney(refundAmt)
        Confirm("Refund ${money(cents ?: left, o.currency)}?",
            "This can't be undone. If the piece comes back, use Relist on the piece to sell it again.", "Refund",
            {
                w.run(scope, "Refunding") {
                    shop.stripe.refund(o.paymentIntent, cents, "$idem-${cents ?: left}")
                    o = o.copy(refunded = o.refunded + (cents ?: left)); refundAmt = ""; bus.changed()
                    w.info = "Refunded."
                }
            }, { ask = null })
    }
}

fun copy(ctx: Context, text: String) {
    (ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("address", text))
}
