package com.amao.daily

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.amao.core.WordItem

private val WordTints = listOf(
    0xFF4A9BD8, 0xFFE2899C, 0xFF9B87D6, 0xFF56B38B, 0xFFE0A45C, 0xFF5BA8C4,
).map { Color(it.toInt()) }

private val WordPills = listOf(
    0xFFE4F3FF, 0xFFFFE7EE, 0xFFF0EAFF, 0xFFE5F7EE, 0xFFFFF0DD, 0xFFE5F6FA,
).map { Color(it.toInt()).copy(alpha = 0.92f) }

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun WordCloudScreen(
    groups: Map<String, List<WordItem>>,
    customWords: List<WordItem>,
    onAddWord: (String, Int, String) -> Unit,
    onRemoveWord: (String) -> Unit,
    onBack: () -> Unit,
) {
    val groupNames = remember(groups) { listOf("会计日常", "会计谎言", "治愈词", "我的词").filter { it == "我的词" || groups.containsKey(it) } + groups.keys.filter { it !in listOf("会计日常", "会计谎言", "治愈词", "我的词") } }
    var selectedGroup by remember { mutableStateOf(groupNames.firstOrNull() ?: "会计日常") }
    var shuffleSeed by remember { mutableIntStateOf(0) }
    var selected by remember { mutableStateOf<WordItem?>(null) }
    var input by remember { mutableStateOf("") }
    var weight by remember { mutableIntStateOf(3) }

    val words: List<WordItem> = if (selectedGroup == "我的词") customWords else groups[selectedGroup].orEmpty()
    val displayWords = remember(words, shuffleSeed) {
        val copy = words.toList()
        if (shuffleSeed == 0) copy else copy.shuffled()
    }

    Box(modifier = Modifier.fillMaxSize()) {
        BusBackdrop(Modifier.matchParentSize())
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("‹", fontSize = 28.sp, color = AmaoColors.Ink, modifier = Modifier.clickable { onBack() })
                    Spacer(Modifier.size(6.dp))
                    Text("会计词云 ☁️", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink)
                    Spacer(Modifier.weight(1f))
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color.White.copy(alpha = 0.78f))
                            .clickable {
                                shuffleSeed += 1
                                selected = null
                            }
                            .padding(horizontal = 12.dp, vertical = 7.dp),
                    ) {
                        Text("换一批 ↻", fontSize = 12.sp, color = AmaoColors.Accent, fontWeight = FontWeight.Medium)
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    groupNames.forEach { name ->
                        val active = name == selectedGroup
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(16.dp))
                                .background(if (active) AmaoColors.AccentSoft else Color.White.copy(alpha = 0.72f))
                                .border(1.dp, if (active) AmaoColors.AccentSoft else AmaoColors.GlassBorder, RoundedCornerShape(16.dp))
                                .clickable {
                                    selectedGroup = name
                                    selected = null
                                }
                                .padding(horizontal = 14.dp, vertical = 7.dp),
                        ) {
                            Text(
                                name,
                                fontSize = 12.sp,
                                color = if (active) Color.White else AmaoColors.InkSoft,
                                fontWeight = if (active) FontWeight.Bold else FontWeight.Normal,
                            )
                        }
                    }
                }
            }

            item {
                GlassCard(alpha = 0.84f) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("☁️", fontSize = 18.sp)
                        Spacer(Modifier.size(6.dp))
                        Text("点一个词，看看它的小注解", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink)
                        Spacer(Modifier.weight(1f))
                        Text("${displayWords.size} 个词", fontSize = 11.sp, color = AmaoColors.InkSoft)
                    }
                    Spacer(Modifier.height(14.dp))
                    if (displayWords.isEmpty()) {
                        Text(
                            "还没有自己的词，在下面加一个吧～",
                            fontSize = 13.sp,
                            color = AmaoColors.InkSoft,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 40.dp),
                            textAlign = TextAlign.Center,
                        )
                    } else {
                        FlowRow(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            displayWords.forEachIndexed { index, item ->
                                val size = (12 + item.weight.coerceIn(1, 5) * 3.4f).sp
                                val pill = WordPills[index % WordPills.size]
                                val tint = WordTints[index % WordTints.size]
                                val isSelected = selected?.word == item.word
                                val tilt = ((index * 7 + shuffleSeed * 3) % 5 - 2) * 1.2f
                                Box(
                                    modifier = Modifier
                                        .graphicsLayer(rotationZ = tilt)
                                        .clip(RoundedCornerShape(18.dp))
                                        .background(if (isSelected) tint else pill)
                                        .border(
                                            1.dp,
                                            if (isSelected) Color.White else tint.copy(alpha = 0.28f),
                                            RoundedCornerShape(18.dp),
                                        )
                                        .clickable { selected = if (isSelected) null else item }
                                        .padding(horizontal = 12.dp, vertical = 7.dp),
                                ) {
                                    Text(
                                        item.word,
                                        fontSize = size,
                                        fontWeight = if (item.weight >= 4 || isSelected) FontWeight.Bold else FontWeight.Medium,
                                        color = if (isSelected) Color.White else tint,
                                    )
                                }
                            }
                        }
                    }
                    selected?.let { item ->
                        Spacer(Modifier.height(14.dp))
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color.White.copy(alpha = 0.82f))
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                        ) {
                            Column {
                                Text("「${item.word}」", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Accent)
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    item.note.ifEmpty { "一个值得被记住的词 ✨" },
                                    fontSize = 12.sp,
                                    color = AmaoColors.Ink,
                                )
                                if (selectedGroup == "我的词") {
                                    Spacer(Modifier.height(8.dp))
                                    Text(
                                        "删除这个词",
                                        fontSize = 11.sp,
                                        color = Color(0xFFD96A6A),
                                        modifier = Modifier.clickable {
                                            onRemoveWord(item.word)
                                            selected = null
                                        },
                                    )
                                }
                            }
                        }
                    }
                }
            }

            item {
                GlassCard(alpha = 0.76f) {
                    Text("✏️ 添加我的词", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink)
                    Spacer(Modifier.height(10.dp))
                    TextField(
                        value = input,
                        onValueChange = { input = it },
                        placeholder = { Text("输入一个词…", fontSize = 13.sp) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Spacer(Modifier.height(8.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("字号权重", fontSize = 12.sp, color = AmaoColors.InkSoft)
                        Spacer(Modifier.size(8.dp))
                        (1..5).forEach { w ->
                            Box(
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(if (weight == w) AmaoColors.AccentSoft else Color.White.copy(alpha = 0.75f))
                                    .clickable { weight = w },
                                contentAlignment = Alignment.Center,
                            ) {
                                Text("$w", fontSize = 12.sp, color = if (weight == w) Color.White else AmaoColors.InkSoft)
                            }
                            Spacer(Modifier.size(4.dp))
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(AmaoColors.AccentSoft)
                            .clickable {
                                if (input.trim().isNotEmpty()) {
                                    onAddWord(input.trim(), weight, "")
                                    input = ""
                                    selectedGroup = "我的词"
                                    selected = null
                                }
                            }
                            .padding(vertical = 11.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("加入我的词云", fontSize = 13.sp, color = Color.White, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}
