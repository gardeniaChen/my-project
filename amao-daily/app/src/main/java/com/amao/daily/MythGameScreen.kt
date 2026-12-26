package com.amao.daily

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.amao.core.MythBubble
import com.amao.core.MythGame
import kotlinx.coroutines.delay

private val BubbleColors = listOf(
    0xFFFFF3C4, 0xFFFFE0EC, 0xFFE9E2FF, 0xFFDFF5E8, 0xFFDDF1FF, 0xFFFFE7CF,
).map { Color(it.toInt()) }

@Composable
fun MythGameScreen(
    pool: List<String>,
    onComplete: (Int) -> Unit,
    onBack: () -> Unit,
) {
    var bubbles by remember { mutableStateOf(MythGame.createRound(pool)) }
    var started by remember { mutableStateOf(false) }
    var elapsed by remember { mutableIntStateOf(0) }
    var completed by remember { mutableStateOf(false) }
    val popped = bubbles.count { it.popped }
    val remaining = MythGame.BUBBLE_COUNT - popped

    LaunchedEffect(started, remaining) {
        if (started && remaining > 0) {
            while (true) {
                delay(1000)
                elapsed += 1
            }
        } else if (started && remaining == 0 && !completed) {
            completed = true
            onComplete(elapsed)
        }
    }

    fun reset() {
        bubbles = MythGame.createRound(pool)
        started = false
        elapsed = 0
        completed = false
    }

    fun pop(bubble: MythBubble) {
        if (!started || bubble.popped) return
        bubbles = bubbles.map { if (it.id == bubble.id) it.copy(popped = true) else it }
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
                    Text("戳破会计的谎言", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink)
                }
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(AmaoColors.AccentSoft)
                            .clickable { started = true }
                            .padding(vertical = 12.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("开始游戏", fontSize = 15.sp, color = Color.White, fontWeight = FontWeight.Bold)
                    }
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color.White.copy(alpha = 0.8f))
                            .clickable { reset() }
                            .padding(horizontal = 22.dp, vertical = 12.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("重置", fontSize = 15.sp, color = AmaoColors.InkSoft)
                    }
                }
            }

            item {
                GlassCard(alpha = 0.82f) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("⭕", fontSize = 18.sp)
                        Spacer(Modifier.size(6.dp))
                        Text("戳破会计的谎言", fontSize = 17.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text("随机冒出的会计谎言，戳破一个少一个，解压又解气～", fontSize = 12.sp, color = AmaoColors.InkSoft)
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                        Text("已戳破谎言 $popped", fontSize = 13.sp, color = AmaoColors.Accent, fontWeight = FontWeight.Bold)
                        Text("剩余 $remaining", fontSize = 13.sp, color = AmaoColors.Ink, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.weight(1f))
                        Text("⏱ ${elapsed}s", fontSize = 12.sp, color = AmaoColors.InkSoft)
                    }
                    Spacer(Modifier.height(10.dp))
                    BoxWithConstraints(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(430.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(Color(0xFFF4FAFF).copy(alpha = 0.55f)),
                    ) {
                        val bubbleSize = (maxWidth / 5.4f).coerceIn(60.dp, 76.dp)
                        bubbles.forEach { bubble ->
                            val alpha by animateFloatAsState(
                                targetValue = if (bubble.popped) 0f else 1f,
                                label = "bubbleAlpha",
                            )
                            val x = (bubble.xPercent / 100f) * maxWidth.value - bubbleSize.value / 2f
                            val y = (bubble.yPercent / 100f) * 430f - bubbleSize.value / 2f
                            Box(
                                modifier = Modifier
                                    .offset(x = x.dp, y = y.dp)
                                    .size(bubbleSize)
                                    .alpha(alpha)
                                    .graphicsLayer(scaleX = alpha, scaleY = alpha)
                                    .clip(CircleShape)
                                    .border(1.dp, Color.White.copy(alpha = 0.9f), CircleShape)
                                    .background(BubbleColors[bubble.colorIndex % BubbleColors.size])
                                    .clickable { pop(bubble) },
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    bubble.text,
                                    fontSize = 10.sp,
                                    lineHeight = 12.sp,
                                    textAlign = TextAlign.Center,
                                    color = AmaoColors.Ink,
                                    fontWeight = FontWeight.Medium,
                                )
                            }
                        }
                        if (completed) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 180.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    "🎉 全部戳破！用时 ${elapsed}s",
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = AmaoColors.Accent,
                                )
                            }
                        }
                    }
                }
            }

            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(AmaoColors.AccentSoft)
                        .clickable { reset() }
                        .padding(vertical = 14.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text("重新开始", fontSize = 15.sp, color = Color.White, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
