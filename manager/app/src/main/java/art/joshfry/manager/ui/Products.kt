package art.joshfry.manager.ui

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import art.joshfry.manager.data.*
import coil.compose.AsyncImage
import java.util.UUID

@Composable
fun ProductsScreen(shop: Shop, bus: Bus, go: (Screen) -> Unit) {
    val w = remember { Work() }
    val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<Product>>(emptyList()) }
    var filter by remember { mutableStateOf("Live") }
    var query by remember { mutableStateOf("") }
    fun load() = w.run(scope, "Loading pieces") {
        list = shop.stripe.products()
        // Pieces that sold since last check flip to "Sold" on the website.
        if (shop.publish(list)) w.info = "Website shop updated (a piece sold or changed)."
    }
    LaunchedEffect(bus.version) { load() }

    Box(Modifier.fillMaxSize()) {
        Column {
            WorkBar(w)
            Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("Live", "Sold out", "Hidden", "Archived", "All").forEach { f ->
                    FilterChip(selected = filter == f, onClick = { filter = f }, label = { Text(f) })
                }
                IconButton(onClick = { load() }) { Icon(Icons.Default.Refresh, "Reload") }
            }
            OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth().padding(horizontal = 8.dp),
                placeholder = { Text("Search name or design") }, singleLine = true)
            val shown = list.filter {
                when (filter) {
                    "Live" -> it.active && it.visible && !it.soldOut
                    "Sold out" -> it.active && it.soldOut
                    "Hidden" -> it.active && !it.visible
                    "Archived" -> !it.active
                    else -> true
                }
            }.filter { query.isBlank() || it.name.contains(query, true) || it.design.contains(query, true) }
            if (shown.isEmpty() && w.busy == null) Text("Nothing here yet.", Modifier.padding(16.dp))
            LazyColumn(contentPadding = PaddingValues(bottom = 88.dp)) {
                val groups = shown.groupBy { it.design.ifBlank { "No design" } }
                groups.forEach { (design, items) ->
                    item { Text("$design (${items.size})", Modifier.padding(start = 12.dp, top = 12.dp), color = Sun) }
                    items(items, key = { it.id }) { p -> ProductRow(shop, p) { go(Screen.EditProduct(p)) } }
                }
            }
        }
        ExtendedFloatingActionButton(onClick = { go(Screen.EditProduct(null)) },
            icon = { Icon(Icons.Default.Add, null) }, text = { Text("New piece") },
            modifier = Modifier.align(Alignment.BottomEnd).padding(16.dp))
    }
}

@Composable
private fun ProductRow(shop: Shop, p: Product, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically) {
        if (p.imgPaths.isEmpty()) Box(Modifier.size(64.dp).clip(RoundedCornerShape(8.dp)).background(MaterialTheme.colorScheme.surfaceVariant),
            contentAlignment = Alignment.Center) { Icon(Icons.Default.Image, null, tint = Sun) }
        else AsyncImage(model = shop.imageUrl(p.imgPaths.first()), contentDescription = null,
            contentScale = ContentScale.Crop, modifier = Modifier.size(64.dp).clip(RoundedCornerShape(8.dp)))
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(p.name, style = MaterialTheme.typography.titleSmall)
            Text(money(p.amount, p.currency) + (p.remaining?.let { if (p.kind != Kind.ONE_OFF) " · $it left" else "" } ?: ""),
                style = MaterialTheme.typography.bodySmall)
            if (p.oversold) Text("Oversold: more buyers than stock. Refund one.", color = MaterialTheme.colorScheme.error)
        }
        AssistChip(onClick = onClick, label = { Text(p.status) })
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun EditProductScreen(shop: Shop, bus: Bus, product: Product?, template: Product?, initialPhotos: List<Uri>, onDone: () -> Unit, onAnother: (Product) -> Unit) {
    val ctx = LocalContext.current
    val w = remember { Work() }
    val scope = rememberCoroutineScope()
    val start = product ?: (template ?: Product(currency = shop.settings.currency))
    val idem = remember { UUID.randomUUID().toString() }

    var name by remember { mutableStateOf(start.name) }
    var design by remember { mutableStateOf(start.design) }
    var desc by remember { mutableStateOf(start.description) }
    var price by remember { mutableStateOf(if (start.amount > 0) "%.2f".format(start.amount / 100.0) else "") }
    var kind by remember { mutableStateOf(start.kind) }
    var stock by remember { mutableStateOf((start.stock ?: 1).toString()) }
    var materials by remember { mutableStateOf(start.materials.ifBlank { "Polymer clay, acrylic and speed paints, satin varnish" }) }
    var size by remember { mutableStateOf(start.size) }
    var tags by remember { mutableStateOf(start.tags) }
    var visible by remember { mutableStateOf(start.visible) }
    var kept by remember { mutableStateOf(if (product != null) start.imgPaths else emptyList()) }
    val added = remember { mutableStateListOf<Uri>().apply { addAll(initialPhotos) } }
    var saved by remember { mutableStateOf(product) }
    var ask by remember { mutableStateOf<String?>(null) }
    var designs by remember { mutableStateOf<List<String>>(emptyList()) }
    LaunchedEffect(Unit) { runCatching { designs = shop.stripe.products().map { it.design }.filter { it.isNotBlank() }.distinct().sorted() } }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(8)) { added.addAll(it) }

    fun build(): Product? {
        val cents = parseMoney(price) ?: run { w.error = "Price looks wrong. Use a number like 35 or 35.00."; return null }
        val st = when (kind) { Kind.ONE_OFF -> 1; Kind.MADE_TO_ORDER -> null; Kind.BATCH -> stock.toIntOrNull() ?: run { w.error = "Stock must be a whole number."; return null } }
        val base = saved ?: start
        return base.copy(name = name.trim(), design = design.trim(), description = desc.trim(), amount = cents,
            currency = shop.settings.currency, kind = kind, stock = st, materials = materials.trim(), size = size.trim(),
            tags = tags.trim(), visible = visible, imgPaths = kept, active = true, formula = start.formula)
    }

    fun save(relist: Boolean = false) {
        val p = build() ?: return
        w.run(scope, "Saving") { step ->
            val r = shop.save(saved, p, added.toList(), idem, relist, step)
            added.clear(); kept = r.imgPaths; saved = r
            bus.changed()
            w.info = if (r.linkActive) "Saved and on sale. The website updates in about a minute." else "Saved. Not on sale (hidden)."
        }
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(12.dp)) {
        WorkBar(w)
        if (saved == null && !visible) Text("Draft: hidden until you switch on Show in shop. Swap the mould preview for real photos of the painted piece first.", color = Sun)
        if (start.formula.isNotBlank()) Text("Mould: ${start.formula}", style = MaterialTheme.typography.bodySmall)
        if (saved?.oversold == true) Text("This piece sold more times than stock. Refund the latest order.", color = MaterialTheme.colorScheme.error)

        Section("Photos")
        Text("First photo is the cover. Daylight, plain background, show the paint up close.", style = MaterialTheme.typography.bodySmall)
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            kept.forEachIndexed { i, path ->
                Thumb(model = shop.imageUrl(path), onRemove = { kept = kept.filterIndexed { j, _ -> j != i } },
                    onFirst = if (i > 0) ({ kept = listOf(path) + kept.filterIndexed { j, _ -> j != i } }) else null)
            }
            added.forEachIndexed { i, u -> Thumb(model = u, onRemove = { added.removeAt(i) }, onFirst = null) }
            OutlinedButton(onClick = { picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                modifier = Modifier.size(96.dp)) { Icon(Icons.Default.AddAPhoto, "Add photos") }
        }

        Section("Details")
        OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), label = { Text("Name") }, singleLine = true)
        OutlinedTextField(design, { design = it }, Modifier.fillMaxWidth(), label = { Text("Design (mould)") }, singleLine = true)
        if (designs.isNotEmpty()) FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            designs.forEach { d -> SuggestionChip(onClick = { design = d }, label = { Text(d) }) }
        }
        OutlinedTextField(desc, { desc = it }, Modifier.fillMaxWidth(), label = { Text("Description (colours, finish, what makes this one unique)") }, minLines = 3)
        OutlinedTextField(price, { price = it }, Modifier.fillMaxWidth(), label = { Text("Price (${shop.settings.currency.uppercase()})") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), singleLine = true)
        OutlinedTextField(materials, { materials = it }, Modifier.fillMaxWidth(), label = { Text("Materials") })
        OutlinedTextField(size, { size = it }, Modifier.fillMaxWidth(), label = { Text("Size, e.g. 30 mm across, cord included?") })
        OutlinedTextField(tags, { tags = it }, Modifier.fillMaxWidth(), label = { Text("Tags (comma separated)") })

        Section("How many")
        Kind.entries.forEach { k ->
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.clickable { kind = k }) {
                RadioButton(kind == k, { kind = k }); Text(k.label)
            }
        }
        if (kind == Kind.BATCH) OutlinedTextField(stock, { stock = it }, label = { Text("Stock") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true)
        if (saved != null && saved!!.stock != null) Text("Sold on current buy link: ${saved!!.sold}")

        Row(verticalAlignment = Alignment.CenterVertically) {
            Switch(visible, { visible = it }); Spacer(Modifier.width(8.dp))
            Text(if (visible) "Show in shop" else "Hidden (buy link switched off)")
        }

        Spacer(Modifier.height(12.dp))
        Button(onClick = { save() }, enabled = w.busy == null, modifier = Modifier.fillMaxWidth()) { Text(if (saved == null) "Save and list" else "Save changes") }

        saved?.let { s ->
            OutlinedButton(onClick = {
                onAnother(Product(name = s.design.ifBlank { s.name }, design = s.design, formula = s.formula, description = "", amount = s.amount,
                    currency = s.currency, kind = s.kind, stock = s.stock, materials = s.materials, size = s.size, tags = s.tags))
            }, modifier = Modifier.fillMaxWidth()) { Text("List another from this design") }
            if (s.soldOut && s.active) OutlinedButton(onClick = { ask = "relist" }, modifier = Modifier.fillMaxWidth()) { Text("Relist (piece came back / made more)") }
            if (s.linkUrl.isNotEmpty() && s.linkActive) OutlinedButton(onClick = {
                ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_TEXT, "${s.name}: ${s.linkUrl}"), "Share buy link"))
            }, modifier = Modifier.fillMaxWidth()) { Text("Share buy link") }
            if (s.active) TextButton(onClick = { ask = "archive" }) { Text("Archive (remove from sale)", color = MaterialTheme.colorScheme.error) }
            else TextButton(onClick = { w.run(scope, "Restoring") { shop.restore(s); saved = s.copy(active = true, visible = false); visible = false; bus.changed() } }) { Text("Restore as hidden") }
        }
        Spacer(Modifier.height(80.dp))
    }

    when (ask) {
        "archive" -> Confirm("Archive this piece?", "It leaves the shop and its buy link stops working. Past orders stay. Stripe never fully deletes products that have prices, so archived pieces stay in the Archived list.",
            "Archive", { w.run(scope, "Archiving") { shop.archive(saved!!); bus.changed(); onDone() } }, { ask = null })
        "relist" -> Confirm("Relist?", "Makes a new buy link with the stock above. Use this if a sale was refunded and the piece came back.",
            "Relist", { save(relist = true) }, { ask = null })
    }
}

@Composable
private fun Thumb(model: Any, onRemove: () -> Unit, onFirst: (() -> Unit)?) {
    Box(Modifier.size(96.dp)) {
        AsyncImage(model = model, contentDescription = null, contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize().clip(RoundedCornerShape(8.dp)))
        IconButton(onClick = onRemove, modifier = Modifier.align(Alignment.TopEnd).size(28.dp)) {
            Icon(Icons.Default.Close, "Remove", tint = Pink)
        }
        if (onFirst != null) IconButton(onClick = onFirst, modifier = Modifier.align(Alignment.BottomStart).size(28.dp)) {
            Icon(Icons.Default.Star, "Make cover", tint = Sun)
        }
    }
}
