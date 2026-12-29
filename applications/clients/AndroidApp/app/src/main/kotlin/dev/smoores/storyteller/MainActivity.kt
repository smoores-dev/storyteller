package dev.smoores.storyteller

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.KeyEvent
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.lifecycle.ViewModelProvider
import dev.smoores.storyteller.data.DisplayOptionsStore
import dev.smoores.storyteller.downloads.DownloadsDestination
import dev.smoores.storyteller.ui.StorytellerApp
import dev.smoores.storyteller.ui.StorytellerViewModel
import dev.smoores.storyteller.ui.UiScale

class MainActivity : ComponentActivity() {
    private lateinit var viewModel: StorytellerViewModel
    private val displayOptionsStore by lazy { DisplayOptionsStore(applicationContext) }

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(UiScale.scaledContext(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        viewModel = ViewModelProvider(
            this,
            StorytellerViewModel.factory(applicationContext),
        )[StorytellerViewModel::class.java]

        setContent { StorytellerApp(viewModel) }
        handleBrowserLoginRedirect(intent)
        handleOpenDownloads(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleBrowserLoginRedirect(intent)
        handleOpenDownloads(intent)
    }

    private fun handleOpenDownloads(intent: Intent?) {
        val destination = DownloadsDestination.forAction(intent?.action) ?: return
        intent?.action = null
        setIntent(intent)
        viewModel.requestDownloadsScreen(destination)
    }

    private fun handleBrowserLoginRedirect(intent: Intent?) {
        val uri = intent?.data ?: return
        if (uri.scheme != "storyteller") return
        if (!::viewModel.isInitialized) return
        intent.data = null
        setIntent(intent)
        viewModel.completeBrowserLogin(uri.toString())
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (handleVolumePageTurn(event)) return true
        return super.dispatchKeyEvent(event)
    }

    private fun handleVolumePageTurn(event: KeyEvent): Boolean {
        if (event.keyCode != KeyEvent.KEYCODE_VOLUME_UP &&
            event.keyCode != KeyEvent.KEYCODE_VOLUME_DOWN
        ) {
            return false
        }
        if (!::viewModel.isInitialized) return false
        val state = viewModel.state.value
        val readingEbook = state.readerOpen != null && state.readerModeName != "audio"
        if (!readingEbook) return false
        // While readaloud or an audiobook is playing, the rocker must keep
        // controlling volume.
        if (state.reader?.isPlaying == true || state.audiobook?.isPlaying == true) return false
        if (!displayOptionsStore.load().volumeKeyPageTurn) return false
        if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
            val command = if (event.keyCode == KeyEvent.KEYCODE_VOLUME_UP) "goLeft" else "goRight"
            viewModel.readerControl(command)
        }
        return true
    }

    override fun onStart() {
        super.onStart()
        viewModel.appDidBecomeActive()
        // Visible now, so the download job or service may be (re)started.
        viewModel.keepDownloadsAlive()
    }

    override fun onResume() {
        super.onResume()
        viewModel.appDidResume()
    }

    override fun onStop() {
        super.onStop()
        // Being recreated is not leaving the app. Swift can also handle this after
        // the new activity's foreground events, which leaves the reader blank.
        if (!isChangingConfigurations) viewModel.appDidEnterBackground()
    }
}
