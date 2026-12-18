package art.joshfry.manager.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import art.joshfry.manager.data.Order
import art.joshfry.manager.data.Product
import art.joshfry.manager.data.Shop

sealed class Screen {
    data object Home : Screen()
    data object Products : Screen()
    data object Orders : Screen()
    data object More : Screen()
    data class EditProduct(val product: Product?, val template: Product? = null, val photos: List<android.net.Uri> = emptyList()) : Screen()
    data object Moulds : Screen()
    data class OrderDetail(val order: Order) : Screen()
    data object Discounts : Screen()
    data object Settings : Screen()
    data object Shipping : Screen()
}

/** Bumped after any change so list screens reload. */
class Bus { var version by mutableIntStateOf(0); fun changed() { version++ } }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun App(shop: Shop, unlocked: Boolean, unlock: () -> Unit, start: String? = null) {
    val scheme = darkColorScheme(primary = Pink, secondary = Sun, background = Leaf, surface = Color(0xFF16382A),
        surfaceVariant = Color(0xFF1F4634), onPrimary = Color.Black)
    MaterialTheme(colorScheme = scheme) {
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            if (!unlocked) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Button(onClick = unlock) { Icon(Icons.Default.Lock, null); Spacer(Modifier.width(8.dp)); Text("Unlock") }
                }
                return@Surface
            }
            val stack = remember { mutableStateListOf<Screen>(if (shop.settings.ready) Screen.Home else Screen.Settings) }
            val bus = remember { Bus() }
            val top = stack.last()
            fun go(s: Screen) { stack.add(s) }
            fun back() { if (stack.size > 1) stack.removeAt(stack.size - 1) }
            fun tab(s: Screen) { stack.clear(); stack.add(s) }
            BackHandler(enabled = stack.size > 1) { back() }
            LaunchedEffect(start) {
                when (start) {
                    "pieces" -> tab(Screen.Products)
                    "orders" -> tab(Screen.Orders)
                    "more" -> tab(Screen.More)
                    "moulds" -> tab(Screen.Moulds)
                    "shipping" -> { tab(Screen.More); go(Screen.Shipping) }
                    "discounts" -> { tab(Screen.More); go(Screen.Discounts) }
                    "settings" -> { tab(Screen.More); go(Screen.Settings) }
                    "new" -> { tab(Screen.Products); go(Screen.EditProduct(null)) }
                    "piece" -> runCatching { shop.stripe.products().first() }.getOrNull()?.let { tab(Screen.Products); go(Screen.EditProduct(it)) }
                    "order" -> runCatching { shop.stripe.orders(null).first.first() }.getOrNull()?.let { tab(Screen.Orders); go(Screen.OrderDetail(it)) }
                }
            }

            val tabs = listOf(
                Triple(Screen.Home, Icons.Default.Home, "Home"),
                Triple(Screen.Products, Icons.Default.ShoppingCart, "Pieces"),
                Triple(Screen.Orders, Icons.Default.LocalShipping, "Orders"),
                Triple(Screen.Moulds, Icons.Default.Build, "Moulds"),
                Triple(Screen.More, Icons.Default.Menu, "More"),
            )
            Scaffold(
                topBar = {
                    Column {
                        if (shop.settings.demo) Text("DEMO: sample data, nothing is saved. Add real keys in Settings.",
                            Modifier.fillMaxWidth().background(Sun).padding(6.dp), color = Color.Black)
                        else if (shop.settings.testMode) Text("TEST MODE: no real money. Listings go to shop-test.json, not the live shop.",
                            Modifier.fillMaxWidth().background(Sun).padding(6.dp), color = Color.Black)
                        TopAppBar(
                            title = { Text(title(top)) },
                            navigationIcon = { if (stack.size > 1) IconButton(onClick = ::back) { Icon(Icons.Default.ArrowBack, "Back") } },
                        )
                    }
                },
                bottomBar = {
                    NavigationBar {
                        tabs.forEach { (s, icon, label) ->
                            NavigationBarItem(selected = stack.first() == s && stack.size == 1, onClick = { tab(s) },
                                icon = { Icon(icon, null) }, label = { Text(label) })
                        }
                    }
                }
            ) { pad ->
                Box(Modifier.padding(pad).fillMaxSize()) {
                    if (!shop.settings.ready && top !is Screen.Settings && top !is Screen.More) {
                        Column(Modifier.padding(24.dp)) {
                            Text("Add your Stripe key and GitHub token first.")
                            Button(onClick = { go(Screen.Settings) }) { Text("Open settings") }
                        }
                    } else when (top) {
                        Screen.Home -> HomeScreen(shop, bus, ::go)
                        Screen.Products -> ProductsScreen(shop, bus, ::go)
                        Screen.Orders -> OrdersScreen(shop, bus, ::go)
                        Screen.More -> MoreScreen(shop, ::go)
                        Screen.Moulds -> MouldsScreen(shop, bus, ::go)
                        is Screen.EditProduct -> EditProductScreen(shop, bus, top.product, top.template, top.photos, onDone = ::back,
                            onAnother = { t -> back(); go(Screen.EditProduct(null, t)) })
                        is Screen.OrderDetail -> OrderDetailScreen(shop, bus, top.order, ::back)
                        Screen.Discounts -> DiscountsScreen(shop)
                        Screen.Settings -> SettingsScreen(shop, bus, onSaved = { if (stack.size > 1) back() else tab(Screen.Home) })
                        Screen.Shipping -> ShippingScreen(shop)
                    }
                }
            }
        }
    }
}

private fun title(s: Screen) = when (s) {
    Screen.Home -> "Shop"
    Screen.Products -> "Pieces"
    Screen.Orders -> "Orders"
    Screen.More -> "More"
    Screen.Moulds -> "Moulds"
    is Screen.EditProduct -> if (s.product == null) "New piece" else "Edit piece"
    is Screen.OrderDetail -> "Order"
    Screen.Discounts -> "Discount codes"
    Screen.Settings -> "Settings"
    Screen.Shipping -> "Shipping and packing"
}
