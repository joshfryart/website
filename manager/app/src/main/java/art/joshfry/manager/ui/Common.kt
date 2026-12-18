package art.joshfry.manager.ui

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import art.joshfry.manager.data.ApiException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

val Pink = Color(0xFFFF4FA8)
val Sun = Color(0xFFFFC928)
val Leaf = Color(0xFF0F2A1C)

/** Busy + error state shared by a screen. */
class Work {
    var busy by mutableStateOf<String?>(null)
    var error by mutableStateOf<String?>(null)
    var info by mutableStateOf<String?>(null)

    fun run(scope: CoroutineScope, label: String = "Working", block: suspend (step: (String) -> Unit) -> Unit) {
        if (busy != null) return
        busy = label; error = null; info = null
        scope.launch {
            try { block { busy = it } }
            catch (e: ApiException) { error = e.message }
            catch (e: Exception) { error = e.message ?: e.toString() }
            finally { busy = null }
        }
    }
}

@Composable
fun WorkBar(w: Work) {
    w.busy?.let {
        Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
            Spacer(Modifier.width(8.dp)); Text(it)
        }
    }
    w.error?.let {
        Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer),
            modifier = Modifier.fillMaxWidth().padding(8.dp)) {
            Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(it, Modifier.weight(1f), color = MaterialTheme.colorScheme.onErrorContainer)
                TextButton(onClick = { w.error = null }) { Text("OK") }
            }
        }
    }
    w.info?.let {
        Card(Modifier.fillMaxWidth().padding(8.dp)) {
            Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(it, Modifier.weight(1f)); TextButton(onClick = { w.info = null }) { Text("OK") }
            }
        }
    }
}

@Composable
fun Section(title: String) {
    Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold,
        modifier = Modifier.padding(top = 16.dp, bottom = 4.dp))
}

@Composable
fun Confirm(title: String, body: String, yes: String, onYes: () -> Unit, onDismiss: () -> Unit) {
    AlertDialog(onDismissRequest = onDismiss, title = { Text(title) }, text = { Text(body) },
        confirmButton = { TextButton(onClick = { onDismiss(); onYes() }) { Text(yes) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } })
}

fun date(sec: Long): String = SimpleDateFormat("MMM d, yyyy h:mm a", Locale.getDefault()).format(Date(sec * 1000))
