package art.joshfry.manager.ui

import android.app.Activity
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import art.joshfry.manager.MouldActivity
import art.joshfry.manager.data.Kind
import art.joshfry.manager.data.Product
import art.joshfry.manager.data.Shop
import art.joshfry.manager.data.money
import java.io.File

/** Moulds: make a mould (print files), then draft shop pieces from it. */
@Composable
fun MouldsScreen(shop: Shop, bus: Bus, go: (Screen) -> Unit) {
    val ctx = LocalContext.current
    val w = remember { Work() }
    val scope = rememberCoroutineScope()
    var products by remember { mutableStateOf<List<Product>>(emptyList()) }
    LaunchedEffect(bus.version) { w.run(scope, "Loading designs") { products = shop.stripe.products() } }

    fun template(design: String, formula: String): Product {
        val same = products.firstOrNull { it.design.equals(design, true) }
        return Product(name = "$design pendant", design = same?.design ?: design, formula = formula.ifBlank { same?.formula ?: "" },
            amount = same?.amount ?: 0, currency = shop.settings.currency, kind = Kind.ONE_OFF, stock = 1,
            materials = same?.materials ?: "", size = same?.size ?: "", tags = same?.tags ?: "", visible = false)
    }

    val maker = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val data = r.data
        if (r.resultCode == Activity.RESULT_OK && data != null) {
            val name = data.getStringExtra(MouldActivity.EXTRA_NAME).orEmpty()
            val formula = data.getStringExtra(MouldActivity.EXTRA_FORMULA).orEmpty()
            val img = data.getStringExtra(MouldActivity.EXTRA_IMAGE)?.let { Uri.fromFile(File(it)) }
            go(Screen.EditProduct(null, template(name, formula), listOfNotNull(img)))
        }
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(12.dp)) {
        WorkBar(w)
        Text("Design a press mould from a formula, save its print files, then draft pendants from it.", style = MaterialTheme.typography.bodyMedium)
        Spacer(Modifier.height(8.dp))
        Button(onClick = { maker.launch(Intent(ctx, MouldActivity::class.java)) }, modifier = Modifier.fillMaxWidth()) { Text("Open mould maker") }
        Text("In the maker: Formula → Shape → Save. Save to phone puts the insert STL (plus bottom half and post if ticked) and a notes file in Downloads › Shop moulds. " +
            "Share sends them to your slicer or computer. Keep stores the design in the maker's list. " +
            "Draft a shop piece brings the design back here as a hidden draft.",
            style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 6.dp))

        Section("Designs in your shop")
        val groups = products.filter { it.design.isNotBlank() }.groupBy { it.design }
        if (groups.isEmpty() && w.busy == null) Text("None yet. Make a mould, or set a Design on a piece.")
        groups.forEach { (design, list) ->
            val live = list.count { it.active && it.visible && !it.soldOut }
            val sold = list.sumOf { it.sold }
            Card(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                Column(Modifier.padding(12.dp)) {
                    Text(design, style = MaterialTheme.typography.titleMedium, color = Sun)
                    Text("${list.size} pieces · $live on sale · $sold sold" + (list.firstOrNull()?.let { " · " + money(it.amount, it.currency) } ?: ""),
                        style = MaterialTheme.typography.bodySmall)
                    list.firstOrNull { it.formula.isNotBlank() }?.let { Text(it.formula, style = MaterialTheme.typography.bodySmall) }
                    TextButton(onClick = { go(Screen.EditProduct(null, template(design, list.firstOrNull { it.formula.isNotBlank() }?.formula ?: "").copy(visible = true))) }) {
                        Text("Draft another piece")
                    }
                }
            }
        }
    }
}
