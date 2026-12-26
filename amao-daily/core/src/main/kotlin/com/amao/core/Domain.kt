package com.amao.core

import kotlinx.serialization.Serializable
import kotlin.random.Random

/** 纯 Kotlin 领域模型：无任何 Android 依赖，可供 Android / 鸿蒙等多端复用。 */

@Serializable
data class TodoItem(
    val id: String,
    val title: String,
    val done: Boolean = false,
    val createdAt: Long = 0L,
)

@Serializable
data class LedgerItem(
    val id: String,
    val title: String,
    /** 金额，单位：分，避免浮点误差 */
    val amountCents: Long,
    val isIncome: Boolean,
    val createdAt: Long = 0L,
)

@Serializable
data class SportItem(
    val id: String,
    val name: String,
    val minutes: Int,
    val createdAt: Long = 0L,
)

@Serializable
data class LawItem(
    val title: String,
    val content: String,
    val source: String,
)

/** 词云词条：weight 1..5 决定字号，note 为点击后展示的释义 / 吐槽。 */
@Serializable
data class WordItem(
    val word: String,
    val weight: Int = 3,
    val note: String = "",
)

@Serializable
data class AppState(
    val nickname: String = "阿毛",
    val todos: List<TodoItem> = emptyList(),
    val ledger: List<LedgerItem> = emptyList(),
    val sports: List<SportItem> = emptyList(),
    val mythBestSeconds: Int? = null,
    val mythClearedCount: Int = 0,
    val customWords: List<WordItem> = emptyList(),
)

data class DayOverview(
    val todoPending: Int,
    val todoDone: Int,
    val incomeCents: Long,
    val expenseCents: Long,
    val sportMinutes: Int,
)

object DomainLogic {
    /** 由平台传入当日 00:00 的时间戳，保证核心统计逻辑跨平台一致。 */
    fun overview(state: AppState, dayStartMillis: Long): DayOverview {
        val todayTodos = state.todos.filter { it.createdAt >= dayStartMillis }
        val todayLedger = state.ledger.filter { it.createdAt >= dayStartMillis }
        val todaySports = state.sports.filter { it.createdAt >= dayStartMillis }
        return DayOverview(
            todoPending = todayTodos.count { !it.done },
            todoDone = todayTodos.count { it.done },
            incomeCents = todayLedger.filter { it.isIncome }.sumOf { it.amountCents },
            expenseCents = todayLedger.filter { !it.isIncome }.sumOf { it.amountCents },
            sportMinutes = todaySports.sumOf { it.minutes },
        )
    }

    fun greetingPrefix(hour: Int): String = when (hour) {
        in 0..5 -> "夜深了"
        in 6..10 -> "早上好"
        in 11..13 -> "中午好"
        in 14..17 -> "下午好"
        else -> "晚上好"
    }

    fun formatYuan(cents: Long): String = "¥%.2f".format(cents / 100.0)
}

@Serializable
data class MythBubble(
    val id: Int,
    val text: String,
    val colorIndex: Int,
    /** 气泡中心在棋盘中的百分比坐标，便于 Android / 鸿蒙共用布局 */
    val xPercent: Float,
    val yPercent: Float,
    val popped: Boolean = false,
)

/** 「戳破会计的谎言」游戏状态机：共 20 个气泡，戳破一个少一个。 */
object MythGame {
    const val BUBBLE_COUNT = 20

    fun createRound(pool: List<String>, seed: Long = System.currentTimeMillis()): List<MythBubble> {
        require(pool.isNotEmpty()) { "谎言题库不能为空" }
        val random = Random(seed)
        val colors = listOf(
            0xFFFFF3C4.toInt(), 0xFFFFE0EC.toInt(), 0xFFE9E2FF.toInt(),
            0xFFDFF5E8.toInt(), 0xFFDDF1FF.toInt(), 0xFFFFE7CF.toInt(),
        )
        // 固定 5 列 x 4 行的散点网格，带轻微抖动，避免气泡互相重叠
        val positions = mutableListOf<Pair<Float, Float>>()
        for (row in 0 until 4) {
            for (col in 0 until 5) {
                val x = 12f + col * 19f + (random.nextFloat() - 0.5f) * 6f
                val y = 12f + row * 23f + (random.nextFloat() - 0.5f) * 6f
                positions.add(x to y)
            }
        }
        positions.shuffle(random)

        return (0 until BUBBLE_COUNT).map { index ->
            MythBubble(
                id = index,
                text = pool[random.nextInt(pool.size)],
                colorIndex = random.nextInt(colors.size),
                xPercent = positions[index].first,
                yPercent = positions[index].second,
            )
        }
    }
}
