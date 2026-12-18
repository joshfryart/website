package art.joshfry.manager.ui

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import art.joshfry.manager.data.*

@Composable
fun HomeScreen(shop: Shop, bus: Bus, go: (Screen) -> Unit) {
    val w = remember { Work() }
    val scope = rememberCoroutineScope()
    var stats by remember { mutableStateOf<Stats?>(null) }
    var toShip by remember { mutableStateOf<Int?>(null) }
    var disputes by remember { mutableStateOf(0) }
    var live by remember { mutableStateOf<Int?>(null) }
    LaunchedEffect(bus.version) {
        w.run(scope, "Loading") {
            stats = shop.stripe.stats()
            val (orders, _) = shop.stripe.orders(null)
            toShip = orders.count { it.shippedAt.isEmpty() && !it.fullyRefunded }
            disputes = orders.count { it.disputed }
            live = shop.stripe.products().count { it.active && it.visible && it.linkActive && !it.soldOut }
        }
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(12.dp)) {
        WorkBar(w)
        if (disputes > 0) Card(Modifier.fillMaxWidth().clickable { go(Screen.Orders) },
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer)) {
            Text("$disputes disputed order(s). Respond in Stripe.", Modifier.padding(12.dp))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Tile("To ship", toShip?.toString() ?: "–", Modifier.weight(1f)) { go(Screen.Orders) }
            Tile("On sale", live?.toString() ?: "–", Modifier.weight(1f)) { go(Screen.Products) }
        }
        stats?.let { s ->
            Section("Last 30 days")
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Tile("Sales", s.count30.toString(), Modifier.weight(1f))
                Tile("Gross", money(s.gross30, s.currency), Modifier.weight(1f))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Tile("Stripe fees", money(s.fees30, s.currency), Modifier.weight(1f))
                Tile("Refunds", money(s.refunds30, s.currency), Modifier.weight(1f))
            }
            Tile("Net to you", money(s.net30, s.currency), Modifier.fillMaxWidth())
            Section("Stripe balance")
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Tile("Available", money(s.available, s.currency), Modifier.weight(1f))
                Tile("Pending", money(s.pending, s.currency), Modifier.weight(1f))
            }
            Text("Stripe pays out to your bank on its schedule (set in the Stripe dashboard).", style = MaterialTheme.typography.bodySmall)
        }
        Spacer(Modifier.height(12.dp))
        Button(onClick = { go(Screen.EditProduct(null)) }, modifier = Modifier.fillMaxWidth()) { Text("List a new piece") }
    }
}

@Composable
private fun Tile(label: String, value: String, modifier: Modifier, onClick: (() -> Unit)? = null) {
    Card(modifier.padding(vertical = 4.dp).then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)) {
        Column(Modifier.padding(12.dp)) {
            Text(label, style = MaterialTheme.typography.labelMedium)
            Text(value, style = MaterialTheme.typography.titleLarge, color = Sun)
        }
    }
}

@Composable
fun MoreScreen(shop: Shop, go: (Screen) -> Unit) {
    val ctx = LocalContext.current
    val w = remember { Work() }
    val scope = rememberCoroutineScope()
    val export = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri ->
        if (uri != null) w.run(scope, "Exporting") { step ->
            val rows = StringBuilder("date,order,buyer,email,country,items,total,shipping,discount,fee,net,refunded,currency,status,shipped,tracking\n")
            var after: String? = null
            var n = 0
            do {
                val (list, more) = shop.stripe.orders(after)
                list.forEach { o ->
                    fun c(s: String) = "\"" + s.replace("\"", "\"\"") + "\""
                    fun m(v: Long?) = v?.let { "%.2f".format(it / 100.0) } ?: ""
                    rows.append(listOf(c(date(o.created)), o.id, c(o.name), c(o.email), o.country, c(o.items.joinToString("; ")),
                        m(o.amountTotal), m(o.shippingCost), m(o.discount), m(o.fee), m(o.net), m(o.refunded),
                        o.currency.uppercase(), o.status, o.shippedAt, c(o.tracking)).joinToString(",")).append('\n')
                }
                n += list.size; step("Exported $n orders")
                after = list.lastOrNull()?.id
            } while (more && after != null && n < 3000)
            ctx.contentResolver.openOutputStream(uri)?.use { it.write(rows.toString().toByteArray()) }
            w.info = "Saved $n orders."
        }
    }
    Column(Modifier.padding(12.dp)) {
        WorkBar(w)
        listOf(
            "Discount codes" to { go(Screen.Discounts) },
            "Shipping rates and packing guide" to { go(Screen.Shipping) },
            "Export orders (CSV, for taxes)" to { export.launch("orders.csv") },
            "Settings and keys" to { go(Screen.Settings) },
            "Open Stripe dashboard" to { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://dashboard.stripe.com"))) },
            "Open website shop" to { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(shop.settings.siteUrl + "/#shop"))) },
        ).forEach { (label, action) ->
            ListItem(headlineContent = { Text(label) }, modifier = Modifier.clickable(onClick = action))
            HorizontalDivider()
        }
    }
}

@Composable
fun DiscountsScreen(shop: Shop) {
    val w = remember { Work() }
    val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<Promo>>(emptyList()) }
    var code by remember { mutableStateOf("") }
    var pct by remember { mutableStateOf(true) }
    var value by remember { mutableStateOf("") }
    var max by remember { mutableStateOf("") }
    fun load() = w.run(scope, "Loading") { list = shop.stripe.promos() }
    LaunchedEffect(Unit) { load() }
    Column(Modifier.padding(12.dp)) {
        WorkBar(w)
        Text("Buyers type the code at checkout. Codes apply to the item, not shipping.", style = MaterialTheme.typography.bodySmall)
        OutlinedTextField(code, { code = it.uppercase().filter { c -> c.isLetterOrDigit() } }, Modifier.fillMaxWidth(), label = { Text("Code, e.g. MARKET10") }, singleLine = true)
        Row(verticalAlignment = Alignment.CenterVertically) {
            RadioButton(pct, { pct = true }); Text("% off"); Spacer(Modifier.width(12.dp))
            RadioButton(!pct, { pct = false }); Text("$ off")
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(value, { value = it }, Modifier.weight(1f), label = { Text(if (pct) "Percent" else "Amount") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), singleLine = true)
            OutlinedTextField(max, { max = it }, Modifier.weight(1f), label = { Text("Max uses (blank = any)") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true)
        }
        Button(onClick = {
            val p = if (pct) value.toIntOrNull()?.takeIf { it in 1..100 } else null
            val a = if (!pct) parseMoney(value)?.takeIf { it > 0 } else null
            if (code.length < 3 || (p == null && a == null)) { w.error = "Need a code (3+ letters) and a valid amount."; return@Button }
            w.run(scope, "Creating") {
                shop.stripe.createPromo(code, p, a, shop.settings.currency, max.toIntOrNull())
                code = ""; value = ""; max = ""; list = shop.stripe.promos()
            }
        }) { Text("Create code") }
        LazyColumn {
            items(list, key = { it.id }) { p ->
                ListItem(headlineContent = { Text(p.code) },
                    supportingContent = { Text("${p.desc} · used ${p.used}${p.max?.let { " of $it" } ?: ""}") },
                    trailingContent = { Switch(p.active, { on -> w.run(scope) { shop.stripe.setPromoActive(p.id, on); list = shop.stripe.promos() } }) })
            }
        }
    }
}

@Composable
fun SettingsScreen(shop: Shop, bus: Bus, onSaved: () -> Unit) {
    val s = shop.settings
    val w = remember { Work() }
    val scope = rememberCoroutineScope()
    var stripe by remember { mutableStateOf(s.stripeKey) }
    var gh by remember { mutableStateOf(s.githubToken) }
    var repo by remember { mutableStateOf(s.repo) }
    var branch by remember { mutableStateOf(s.branch) }
    var site by remember { mutableStateOf(s.siteUrl) }
    var cur by remember { mutableStateOf(s.currency) }
    var bio by remember { mutableStateOf(s.biometric) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(12.dp)) {
        WorkBar(w)
        Text("Keys stay on this phone in encrypted storage. Use a Stripe restricted key (rk_...) and a GitHub fine-grained token for this one repo. Setup steps are in manager/README.md.",
            style = MaterialTheme.typography.bodySmall)
        Section("Stripe")
        OutlinedTextField(stripe, { stripe = it.trim() }, Modifier.fillMaxWidth(), label = { Text("Restricted key (rk_test_... or rk_live_...)") },
            visualTransformation = PasswordVisualTransformation(), singleLine = true)
        if (stripe.startsWith("sk_")) Text("That's a full secret key. Use a restricted key instead so a lost phone can't empty your account.", color = MaterialTheme.colorScheme.error)
        OutlinedTextField(cur, { cur = it.lowercase().take(3) }, label = { Text("Currency") }, singleLine = true)
        Section("Website (GitHub)")
        OutlinedTextField(gh, { gh = it.trim() }, Modifier.fillMaxWidth(), label = { Text("GitHub token") },
            visualTransformation = PasswordVisualTransformation(), singleLine = true)
        OutlinedTextField(repo, { repo = it.trim() }, Modifier.fillMaxWidth(), label = { Text("Repo (owner/name)") }, singleLine = true)
        OutlinedTextField(branch, { branch = it.trim() }, Modifier.fillMaxWidth(), label = { Text("Branch the site publishes from (blank = default)") }, singleLine = true)
        OutlinedTextField(site, { site = it.trim() }, Modifier.fillMaxWidth(), label = { Text("Site URL") }, singleLine = true)
        Section("Security")
        Row(verticalAlignment = Alignment.CenterVertically) {
            Switch(bio, { bio = it }); Spacer(Modifier.width(8.dp)); Text("Ask for fingerprint / PIN when opening")
        }
        Spacer(Modifier.height(12.dp))
        Button(onClick = {
            s.stripeKey = stripe; s.githubToken = gh; s.repo = repo; s.branch = branch; s.siteUrl = site; s.currency = cur; s.biometric = bio
            w.run(scope, "Checking keys") { step ->
                step("Checking Stripe"); shop.stripe.account()
                step("Checking GitHub"); val g = shop.github.check()
                w.info = "Both work. GitHub: $g. ${if (s.testMode) "Stripe is in TEST mode." else "Stripe is LIVE."}"
                bus.changed()
            }
        }, modifier = Modifier.fillMaxWidth()) { Text("Save and test") }
        TextButton(onClick = onSaved) { Text("Done") }
        OutlinedButton(onClick = {
            s.stripeKey = "demo"; s.githubToken = "demo"; stripe = "demo"; gh = "demo"; bus.changed(); onSaved()
        }, modifier = Modifier.fillMaxWidth()) { Text("Try demo mode (sample data, no accounts)") }
    }
}

@Composable
fun ShippingScreen(shop: Shop) {
    val s = shop.settings
    val w = remember { Work() }
    val scope = rememberCoroutineScope()
    var ca by remember { mutableStateOf(s.shipCA) }
    var us by remember { mutableStateOf(s.shipUS) }
    var intl by remember { mutableStateOf(s.shipIntl) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(12.dp)) {
        WorkBar(w)
        Text("Buyer pays shipping. Leave a region blank to not ship there. Enter 0 for free shipping.", style = MaterialTheme.typography.bodySmall)
        listOf(Triple("Canada", ca) { v: String -> ca = v }, Triple("United States", us) { v: String -> us = v },
            Triple("International (UK, EU, AU, NZ, JP, more)", intl) { v: String -> intl = v }).forEach { (label, v, set) ->
            OutlinedTextField(v, set, Modifier.fillMaxWidth(), label = { Text("$label ($)") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), singleLine = true)
        }
        Text("Checkout lets buyers pick any offered rate, so the app flags orders where someone picked a cheaper region than their address.",
            style = MaterialTheme.typography.bodySmall)
        Button(onClick = {
            if (listOf(ca, us, intl).any { it.isNotBlank() && parseMoney(it) == null }) { w.error = "Rates must be numbers like 15 or 15.00."; return@Button }
            if (parseMoney(ca) == null && parseMoney(us) == null && parseMoney(intl) == null) { w.error = "Set at least one region."; return@Button }
            s.shipCA = ca; s.shipUS = us; s.shipIntl = intl
            w.run(scope, "Updating buy links") { step -> shop.rebuildLinks(step); w.info = "Shipping updated on every live piece." }
        }, modifier = Modifier.fillMaxWidth()) { Text("Save and update all buy links") }

        Section("Packing a pendant for Canada Post")
        Text(PACKING)
    }
}

private val PACKING = """
1. Wrap: pendant in a small zip bag or tissue, so paint and varnish don't rub. Let varnish cure fully first (tacky varnish sticks to plastic).
2. Protect: a small card stiffener (two squares of cereal-box card) on each side, or a tiny box. Add a thank-you card.
3. Mailer: small bubble mailer. Write the full address clearly, with postal code, and your return address top left.

Which service:
• Oversize Lettermail: packed piece must be no thicker than 20 mm, no bigger than 380 × 270 mm, max 500 g. Cheapest, but no tracking and no insurance. Measure the packed mailer, not the pendant. Rigid or lumpy pieces can be refused or charged parcel rates.
• Tracked parcel (e.g. Expedited Parcel): tracking and some coverage. Use it for higher-value orders. Tracking is your proof if a buyer claims "not received" through their bank.
• Rule of thumb: set the Canada rate in this app to what tracked shipping costs you, so you're never out of pocket.

Save money: sign up free for Canada Post Solutions for Small Business for discounts, and buy labels online (Snap Ship) instead of at the counter.

Going international later: goods need a customs form (CN22/CN23) and a tracked service such as Tracked Packet. Declare honestly: "polymer clay pendant", value paid.

Check current sizes and prices at canadapost-postescanada.ca before you set rates; they change.
""".trimIndent()
