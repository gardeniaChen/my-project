package com.amao.daily

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.amao.core.DomainLogic

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val laws = Content.laws(this)
        val quotes = Content.quotes(this)
        val greetings = Content.greetings(this)
        val myths = Content.myths(this)
        val wordCloud = Content.wordCloud(this)

        setContent {
            AmaoTheme {
                val vm: MainViewModel = viewModel()
                val state by vm.state.collectAsStateWithLifecycle()
                var route by remember { mutableStateOf("home") }
                var lawOffset by remember { mutableIntStateOf(0) }

                val overview = DomainLogic.overview(state, vm.todayStart())
                val daySeed = vm.todayEpochDay().toInt() + lawOffset
                val lawIndex = (daySeed % laws.size + laws.size) % laws.size
                val law = laws.getOrNull(lawIndex)
                val quote = quotes[(daySeed % quotes.size + quotes.size) % quotes.size]

                val back: () -> Unit = { route = "home" }

                when (route) {
                    "todo" -> TodoScreen(state, overview, vm::addTodo, vm::toggleTodo, vm::removeTodo, back)
                    "ledger" -> LedgerScreen(state, overview, vm::addLedger, vm::removeLedger, back)
                    "sport" -> SportScreen(state, vm::addSport, back)
                    "law" -> LawScreen(laws, back)
                    "settings" -> SettingsScreen(state, vm::setNickname, back)
                    "wordcloud" -> WordCloudScreen(
                        groups = wordCloud,
                        customWords = state.customWords,
                        onAddWord = vm::addCustomWord,
                        onRemoveWord = vm::removeCustomWord,
                        onBack = back,
                    )
                    "game" -> MythGameScreen(
                        pool = myths,
                        onComplete = { seconds -> vm.recordMythResult(seconds) },
                        onBack = back,
                    )
                    else -> HomeScreen(
                        state = state,
                        overview = overview,
                        law = law,
                        quote = quote,
                        greetings = greetings,
                        onNavigate = { route = it },
                        onNextLaw = { lawOffset += 1 },
                        onShare = { shareToday(state.nickname, quote) },
                    )
                }
            }
        }
    }

    private fun shareToday(nickname: String, quote: String) {
        val text = "阿毛日常 · ${DomainLogic.greetingPrefix(java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY))}，${nickname}👋\n「$quote」"
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, text)
        }
        startActivity(Intent.createChooser(intent, "分享今日心情"))
    }
}
