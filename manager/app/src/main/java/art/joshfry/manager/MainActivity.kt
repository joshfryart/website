package art.joshfry.manager

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.compose.runtime.mutableStateOf
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import art.joshfry.manager.data.Settings
import art.joshfry.manager.data.Shop
import art.joshfry.manager.ui.App

class MainActivity : FragmentActivity() {
    private val unlocked = mutableStateOf(false)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val settings = Settings(applicationContext)
        val shop = Shop(applicationContext, settings)
        // Demo mode: sample data, nothing saved. Also used by CI to take screenshots.
        if (intent?.getBooleanExtra("demo", false) == true) { settings.stripeKey = "demo"; settings.githubToken = "demo" }
        val start = intent?.getStringExtra("screen")
        unlocked.value = !settings.biometric
        setContent { App(shop, unlocked.value, ::unlock, start) }
        if (start == "maker") startActivity(android.content.Intent(this, MouldActivity::class.java))
        if (!unlocked.value) unlock()
    }

    private fun unlock() {
        val auth = BiometricManager.Authenticators.BIOMETRIC_WEAK or BiometricManager.Authenticators.DEVICE_CREDENTIAL
        if (BiometricManager.from(this).canAuthenticate(auth) != BiometricManager.BIOMETRIC_SUCCESS) {
            // No lock set up on the phone: nothing to check against.
            unlocked.value = true
            return
        }
        val prompt = BiometricPrompt(this, ContextCompat.getMainExecutor(this), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) { unlocked.value = true }
        })
        prompt.authenticate(BiometricPrompt.PromptInfo.Builder()
            .setTitle("Unlock Shop Manager")
            .setAllowedAuthenticators(auth)
            .build())
    }
}
