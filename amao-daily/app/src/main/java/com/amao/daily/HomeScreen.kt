package com.amao.daily

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.amao.core.AppState
import com.amao.core.DayOverview
import com.amao.core.DomainLogic
import com.amao.core.LawItem
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    alpha: Float = 0.68f,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(22.dp))
            .background(AmaoColors.Glass.copy(alpha = alpha))
            .border(1.dp, AmaoColors.GlassBorder, RoundedCornerShape(22.dp))
            .padding(horizontal = 18.dp, vertical = 16.dp),
        content = content,
    )
}

@Composable
fun HomeScreen(
    state: AppState,
    overview: DayOverview,
    law: LawItem?,
    quote: String,
    greetings: GreetingBank,
    onNavigate: (String) -> Unit,
    onNextLaw: () -> Unit,
    onShare: () -> Unit,
) {
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) {
        while (true) {
            now = System.currentTimeMillis()
            delay(1000)
        }
    }
    val hour = java.util.Calendar.getInstance().apply { timeInMillis = now }
        .get(java.util.Calendar.HOUR_OF_DAY)
    val greeting = when (hour) {
        in 0..5 -> DomainLogic.greetingPrefix(hour) to greetings.night
        in 6..10 -> DomainLogic.greetingPrefix(hour) to greetings.morning
        in 11..13 -> DomainLogic.greetingPrefix(hour) to greetings.noon
        in 14..17 -> DomainLogic.greetingPrefix(hour) to greetings.afternoon
        else -> DomainLogic.greetingPrefix(hour) to greetings.evening
    }
    val greetingWord = greeting.second.randomOrNull() ?: greeting.first
    val timeText = SimpleDateFormat("yyyy年MM月dd日 HH:mm:ss", Locale.CHINA).format(Date(now))
    Box(modifier = Modifier.fillMaxSize()) {
        BusBackdrop(Modifier.matchParentSize())

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color.White.copy(alpha = 0.55f))
                            .clickable { onNavigate("settings") },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("≡", fontSize = 24.sp, color = AmaoColors.Ink)
                    }
                    Spacer(Modifier.size(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text("首页", fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, color = AmaoColors.Ink)
                        Text("今天也是美好的一天", fontSize = 11.sp, color = AmaoColors.InkSoft)
                    }
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .background(Color(0xFF8FA7B5).copy(alpha = 0.82f))
                            .clickable { onShare() }
                            .padding(horizontal = 14.dp, vertical = 8.dp),
                    ) {
                        Text("+ 我也发一张", fontSize = 12.sp, color = Color.White, fontWeight = FontWeight.Medium)
                    }
                }
            }

            item {
                GlassCard(alpha = 0.66f) {
                    Text(
                        "$greetingWord🌅，${state.nickname}👋",
                        fontSize = 28.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = AmaoColors.Accent,
                    )
                    Spacer(Modifier.height(8.dp))
                    Text("「$quote」", fontSize = 13.sp, color = AmaoColors.InkSoft)
                    Spacer(Modifier.height(10.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("🕐", fontSize = 12.sp)
                        Spacer(Modifier.size(4.dp))
                        Text(timeText, fontSize = 12.sp, color = AmaoColors.InkSoft)
                    }
                }
            }

            item {
                GlassCard(alpha = 0.78f, modifier = Modifier.clickable { onNextLaw() }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("📜", fontSize = 18.sp)
                        Spacer(Modifier.size(6.dp))
                        Text("每日法条", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink)
                        Spacer(Modifier.size(4.dp))
                        Text("📖", fontSize = 15.sp)
                        Spacer(Modifier.weight(1f))
                        Text("轻点换一条 ↻", fontSize = 10.sp, color = AmaoColors.InkSoft)
                    }
                    Spacer(Modifier.height(10.dp))
                    law?.let {
                        Text(it.content, fontSize = 13.sp, lineHeight = 21.sp, color = AmaoColors.Ink)
                        Spacer(Modifier.height(8.dp))
                        Text(
                            "—${it.source}",
                            fontSize = 11.sp,
                            color = AmaoColors.InkSoft,
                            modifier = Modifier.fillMaxWidth(),
                            textAlign = TextAlign.End,
                        )
                    }
                }
            }

            item {
                GlassCard(alpha = 0.72f) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("📊", fontSize = 17.sp)
                        Spacer(Modifier.size(6.dp))
                        Text("今日概览", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink)
                        Spacer(Modifier.size(4.dp))
                        Text("🎯", fontSize = 15.sp)
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OverviewCell("${overview.todoPending}", "待办未完成", Modifier.weight(1f))
                        OverviewCell("${overview.todoDone}", "待办已完成", Modifier.weight(1f))
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OverviewCell(DomainLogic.formatYuan(overview.incomeCents), "今日收入", Modifier.weight(1f))
                        OverviewCell(DomainLogic.formatYuan(overview.expenseCents), "今日支出", Modifier.weight(1f))
                    }
                }
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    FeatureTile("📝", "待办", Modifier.weight(1f)) { onNavigate("todo") }
                    FeatureTile("💰", "记账", Modifier.weight(1f)) { onNavigate("ledger") }
                    FeatureTile("🏃", "运动", Modifier.weight(1f)) { onNavigate("sport") }
                }
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    FeatureTile("🫧", "戳破谎言", Modifier.weight(1f)) { onNavigate("game") }
                    FeatureTile("📖", "法条库", Modifier.weight(1f)) { onNavigate("law") }
                    FeatureTile("⚙️", "设置", Modifier.weight(1f)) { onNavigate("settings") }
                }
            }

            item {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(AmaoColors.Glass.copy(alpha = 0.76f))
                        .border(1.dp, AmaoColors.GlassBorder, RoundedCornerShape(18.dp))
                        .clickable { onNavigate("wordcloud") }
                        .padding(horizontal = 16.dp, vertical = 14.dp),
                ) {
                    Text("☁️", fontSize = 26.sp)
                    Spacer(Modifier.size(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text("会计词云", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink)
                        Text("点词看注解，也可以添加自己的词", fontSize = 11.sp, color = AmaoColors.InkSoft)
                    }
                    Text("›", fontSize = 20.sp, color = AmaoColors.InkSoft)
                }
            }

            item {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color.White.copy(alpha = 0.5f))
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(22.dp)
                            .clip(CircleShape)
                            .background(Color(0xFFE96A66)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("🧸", fontSize = 11.sp)
                    }
                    Spacer(Modifier.size(8.dp))
                    Text(
                        "这个世界会好的_🍟：$quote",
                        fontSize = 12.sp,
                        color = AmaoColors.InkSoft,
                        maxLines = 1,
                    )
                }
            }
        }
    }
}

@Composable
private fun OverviewCell(value: String, label: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0xFFF5FBFF).copy(alpha = 0.75f))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(value, fontSize = 22.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Accent)
        Text(label, fontSize = 11.sp, color = AmaoColors.InkSoft)
    }
}

@Composable
private fun FeatureTile(emoji: String, label: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(18.dp))
            .background(AmaoColors.Glass.copy(alpha = 0.72f))
            .border(1.dp, AmaoColors.GlassBorder, RoundedCornerShape(18.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 12.dp, horizontal = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(emoji, fontSize = 26.sp)
        Spacer(Modifier.height(4.dp))
        Text(label, fontSize = 12.sp, color = AmaoColors.Ink, fontWeight = FontWeight.Medium)
    }
}
