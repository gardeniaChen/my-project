package com.amao.daily

import android.content.Context
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.amao.core.AppState
import com.amao.core.LawItem
import com.amao.core.LedgerItem
import com.amao.core.SportItem
import com.amao.core.TodoItem
import com.amao.core.WordItem
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID

@Serializable
data class GreetingBank(
    val morning: List<String> = listOf("早上好"),
    val noon: List<String> = listOf("中午好"),
    val afternoon: List<String> = listOf("下午好"),
    val evening: List<String> = listOf("晚上好"),
    val night: List<String> = listOf("夜深了"),
)

/** 统一读取 shared-data 同步过来的 JSON；若资源缺失则退回内置内容，保证 App 永远可运行。 */
object Content {
    private val json = Json { ignoreUnknownKeys = true }

    fun greetings(context: Context): GreetingBank =
        readAsset(context, "greetings.json")?.let { runCatching { json.decodeFromString<GreetingBank>(it) }.getOrNull() }
            ?: GreetingBank()

    fun laws(context: Context): List<LawItem> =
        readAsset(context, "laws.json")?.let { runCatching { json.decodeFromString<List<LawItem>>(it) }.getOrNull() }
            ?: listOf(
                LawItem(
                    "滞纳金",
                    "纳税人未按照规定期限缴纳税款的，扣缴义务人未按照规定期限解缴税款的，税务机关除责令限期缴纳外，从滞纳税款之日起，按日加收滞纳税款万分之五的滞纳金。",
                    "《中华人民共和国税收征收管理法》第三十二条",
                )
            )

    fun quotes(context: Context): List<String> =
        readAsset(context, "quotes.json")?.let { runCatching { json.decodeFromString<List<String>>(it) }.getOrNull() }
            ?: listOf("把烦恼交给风，把快乐留给自己🍃", "这个世界会好的🍟🧸")

    fun myths(context: Context): List<String> =
        readAsset(context, "myths.json")?.let { runCatching { json.decodeFromString<List<String>>(it) }.getOrNull() }
            ?: listOf("账面都对得上", "报表我核实过", "合同我都存档了", "我会按期申报", "数据百分百准确")

    fun wordCloud(context: Context): Map<String, List<WordItem>> =
        readAsset(context, "wordcloud.json")?.let {
            runCatching { json.decodeFromString<Map<String, List<WordItem>>>(it) }.getOrNull()
        } ?: mapOf("会计日常" to listOf(WordItem("对账", 5, "账面与银行流水终会相逢"), WordItem("报销", 4, "贴票是修行")))

    private fun readAsset(context: Context, name: String): String? =
        runCatching { context.assets.open(name).bufferedReader().use { it.readText() } }.getOrNull()
}

class Store(context: Context) {
    private val prefs = context.getSharedPreferences("amao_daily_state", Context.MODE_PRIVATE)
    private val json = Json { ignoreUnknownKeys = true }

    fun load(): AppState {
        val raw = prefs.getString("state", null) ?: return initialState()
        return runCatching { json.decodeFromString<AppState>(raw) }.getOrDefault(initialState())
    }

    fun save(state: AppState) {
        prefs.edit().putString("state", json.encodeToString(state)).apply()
    }

    /** 首次打开预置 3 条示例待办，让首页概览与参考图一致（2 未完成 / 1 已完成）。 */
    private fun initialState(): AppState {
        val todayStart = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
        return AppState(
            nickname = "阿毛",
            todos = listOf(
                TodoItem(UUID.randomUUID().toString(), "核对本月进项发票", false, todayStart + 60_000),
                TodoItem(UUID.randomUUID().toString(), "整理银行流水并归档", false, todayStart + 120_000),
                TodoItem(UUID.randomUUID().toString(), "完成 monthly 申报表", true, todayStart + 180_000),
            ),
        )
    }
}

class MainViewModel(application: android.app.Application) : AndroidViewModel(application) {
    private val store = Store(application)
    private val _state = MutableStateFlow(store.load())
    val state: StateFlow<AppState> = _state.asStateFlow()

    private fun update(transform: (AppState) -> AppState) {
        val next = transform(_state.value)
        _state.value = next
        viewModelScope.launch { store.save(next) }
    }

    fun now(): Long = System.currentTimeMillis()
    fun todayStart(): Long = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
    fun todayEpochDay(): Long = LocalDate.now().toEpochDay()

    fun addTodo(title: String) {
        val text = title.trim()
        if (text.isEmpty()) return
        update { it.copy(todos = it.todos + TodoItem(UUID.randomUUID().toString(), text, false, now())) }
    }

    fun toggleTodo(id: String) = update { s ->
        s.copy(todos = s.todos.map { if (it.id == id) it.copy(done = !it.done) else it })
    }

    fun removeTodo(id: String) = update { s -> s.copy(todos = s.todos.filterNot { it.id == id }) }

    fun addLedger(title: String, amountYuan: String, isIncome: Boolean) {
        val cents = (amountYuan.trim().toDoubleOrNull()?.times(100) ?: return).toLong()
        if (cents <= 0) return
        update { s ->
            s.copy(
                ledger = s.ledger + LedgerItem(
                    UUID.randomUUID().toString(),
                    title.trim().ifEmpty { if (isIncome) "收入" else "支出" },
                    cents,
                    isIncome,
                    now(),
                )
            )
        }
    }

    fun removeLedger(id: String) = update { s -> s.copy(ledger = s.ledger.filterNot { it.id == id }) }

    fun addSport(name: String, minutes: Int) {
        if (minutes <= 0) return
        update { s ->
            s.copy(
                sports = s.sports + SportItem(
                    UUID.randomUUID().toString(),
                    name.trim().ifEmpty { "散步" },
                    minutes,
                    now(),
                )
            )
        }
    }

    fun setNickname(name: String) = update { it.copy(nickname = name.trim().ifEmpty { "阿毛" }) }

    fun recordMythResult(elapsedSeconds: Int) = update { s ->
        val best = s.mythBestSeconds?.let { minOf(it, elapsedSeconds) } ?: elapsedSeconds
        s.copy(mythBestSeconds = best, mythClearedCount = s.mythClearedCount + 1)
    }

    fun addCustomWord(word: String, weight: Int, note: String = "") {
        val text = word.trim()
        if (text.isEmpty()) return
        val safeWeight = weight.coerceIn(1, 5)
        update { s ->
            s.copy(customWords = s.customWords.filterNot { it.word == text } + WordItem(text, safeWeight, note.trim()))
        }
    }

    fun removeCustomWord(word: String) = update { s ->
        s.copy(customWords = s.customWords.filterNot { it.word == word })
    }
}
