package com.amao.daily

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.amao.core.AppState
import com.amao.core.DayOverview
import com.amao.core.DomainLogic
import com.amao.core.LawItem
import com.amao.core.LedgerItem
import com.amao.core.TodoItem

@Composable
fun SubPage(title: String, onBack: () -> Unit, content: LazyListScope.() -> Unit) {
    Box(modifier = Modifier.fillMaxSize()) {
        BusBackdrop(Modifier.matchParentSize())
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 16.dp, vertical = 16.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("‹", fontSize = 30.sp, color = AmaoColors.Ink, modifier = Modifier.clickable { onBack() })
                Spacer(Modifier.size(6.dp))
                Text(title, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = AmaoColors.Ink)
            }
            Spacer(Modifier.height(14.dp))
            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                content = content,
            )
        }
    }
}

@Composable
private fun PrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Button(
        onClick = onClick,
        modifier = modifier,
        colors = ButtonDefaults.buttonColors(containerColor = AmaoColors.AccentSoft),
        shape = RoundedCornerShape(12.dp),
    ) {
        Text(text, color = Color.White, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun TodoScreen(state: AppState, overview: DayOverview, onAdd: (String) -> Unit, onToggle: (String) -> Unit, onRemove: (String) -> Unit, onBack: () -> Unit) {
    var draft by remember { mutableStateOf("") }
    SubPage("📝 待办清单", onBack) {
        item {
            GlassCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("今日待办：未完成 ${overview.todoPending} · 已完成 ${overview.todoDone}", fontSize = 13.sp, color = AmaoColors.InkSoft)
                }
                Spacer(Modifier.height(10.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = draft,
                        onValueChange = { draft = it },
                        placeholder = { Text("记一件要做的事…", fontSize = 13.sp) },
                        modifier = Modifier.weight(1f),
                        singleLine = true,
                    )
                    Spacer(Modifier.size(8.dp))
                    PrimaryButton("添加", {
                        onAdd(draft)
                        draft = ""
                    })
                }
            }
        }
        items(state.todos, key = { it.id }) { item ->
            TodoRow(item, onToggle, onRemove)
        }
    }
}

@Composable
private fun TodoRow(item: TodoItem, onToggle: (String) -> Unit, onRemove: (String) -> Unit) {
    GlassCard(alpha = 0.82f) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .size(24.dp)
                    .clip(CircleShape)
                    .background(if (item.done) AmaoColors.AccentSoft else Color.White)
                    .clickable { onToggle(item.id) },
                contentAlignment = Alignment.Center,
            ) {
                if (item.done) Text("✓", fontSize = 13.sp, color = Color.White)
            }
            Spacer(Modifier.size(10.dp))
            Text(
                item.title,
                fontSize = 14.sp,
                color = if (item.done) AmaoColors.InkSoft else AmaoColors.Ink,
                modifier = Modifier.weight(1f),
            )
            Text("✕", fontSize = 14.sp, color = AmaoColors.InkSoft, modifier = Modifier.clickable { onRemove(item.id) })
        }
    }
}

@Composable
fun LedgerScreen(state: AppState, overview: DayOverview, onAdd: (String, String, Boolean) -> Unit, onRemove: (String) -> Unit, onBack: () -> Unit) {
    var title by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    var isIncome by remember { mutableStateOf(false) }
    SubPage("💰 记账本", onBack) {
        item {
            GlassCard {
                Text("今日收入 ${DomainLogic.formatYuan(overview.incomeCents)} · 今日支出 ${DomainLogic.formatYuan(overview.expenseCents)}", fontSize = 13.sp, color = AmaoColors.InkSoft)
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    PrimaryButton("支出", { isIncome = false }, Modifier.weight(1f))
                    PrimaryButton("收入", { isIncome = true }, Modifier.weight(1f))
                }
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    placeholder = { Text("备注（如：午餐 / 报销）", fontSize = 13.sp) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = amount,
                        onValueChange = { amount = it },
                        placeholder = { Text("金额（元）", fontSize = 13.sp) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.weight(1f),
                        singleLine = true,
                    )
                    Spacer(Modifier.size(8.dp))
                    PrimaryButton("记一笔", {
                        onAdd(title, amount, isIncome)
                        title = ""
                        amount = ""
                    })
                }
            }
        }
        items(state.ledger.reversed(), key = { it.id }) { item ->
            LedgerRow(item, onRemove)
        }
    }
}

@Composable
private fun LedgerRow(item: LedgerItem, onRemove: (String) -> Unit) {
    GlassCard(alpha = 0.82f) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(if (item.isIncome) "📥" else "📤", fontSize = 16.sp)
            Spacer(Modifier.size(8.dp))
            Text(item.title, fontSize = 14.sp, modifier = Modifier.weight(1f))
            Text(
                (if (item.isIncome) "+" else "-") + DomainLogic.formatYuan(item.amountCents),
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                color = if (item.isIncome) AmaoColors.Accent else Color(0xFFE07A7A),
            )
            Spacer(Modifier.size(8.dp))
            Text("✕", fontSize = 13.sp, color = AmaoColors.InkSoft, modifier = Modifier.clickable { onRemove(item.id) })
        }
    }
}

@Composable
fun SportScreen(state: AppState, onAdd: (String, Int) -> Unit, onBack: () -> Unit) {
    var name by remember { mutableStateOf("") }
    var minutes by remember { mutableStateOf("") }
    SubPage("🏃 运动打卡", onBack) {
        item {
            GlassCard {
                Text("动一动，烦恼少一点 🌿", fontSize = 13.sp, color = AmaoColors.InkSoft)
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    placeholder = { Text("项目（如：散步 / 拉伸）", fontSize = 13.sp) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = minutes,
                        onValueChange = { minutes = it },
                        placeholder = { Text("分钟", fontSize = 13.sp) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f),
                        singleLine = true,
                    )
                    Spacer(Modifier.size(8.dp))
                    PrimaryButton("打卡", {
                        onAdd(name, minutes.toIntOrNull() ?: 0)
                        name = ""
                        minutes = ""
                    })
                }
            }
        }
        items(state.sports.reversed(), key = { it.id }) { item ->
            GlassCard(alpha = 0.82f) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("🏅", fontSize = 16.sp)
                    Spacer(Modifier.size(8.dp))
                    Text("${item.name} · ${item.minutes} 分钟", fontSize = 14.sp)
                }
            }
        }
    }
}

@Composable
fun LawScreen(laws: List<LawItem>, onBack: () -> Unit) {
    SubPage("📖 每日法条库", onBack) {
        items(laws, key = { it.source }) { law ->
            GlassCard(alpha = 0.82f) {
                Text("📜 ${law.title}", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink)
                Spacer(Modifier.height(8.dp))
                Text(law.content, fontSize = 13.sp, lineHeight = 20.sp, color = AmaoColors.Ink)
                Spacer(Modifier.height(8.dp))
                Text("—${law.source}", fontSize = 11.sp, color = AmaoColors.InkSoft)
            }
        }
    }
}

@Composable
fun SettingsScreen(state: AppState, onNickname: (String) -> Unit, onBack: () -> Unit) {
    var draft by remember { mutableStateOf(state.nickname) }
    SubPage("⚙️ 设置", onBack) {
        item {
            GlassCard {
                Text("昵称", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink)
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = draft,
                        onValueChange = { draft = it },
                        modifier = Modifier.weight(1f),
                        singleLine = true,
                    )
                    Spacer(Modifier.size(8.dp))
                    PrimaryButton("保存", { onNickname(draft) })
                }
            }
        }
        item {
            GlassCard(alpha = 0.82f) {
                Text("🫧 戳破会计的谎言", fontSize = 14.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(6.dp))
                Text(
                    "通关次数 ${state.mythClearedCount} 次 · 最快 ${state.mythBestSeconds?.let { "${it}s" } ?: "暂无"}",
                    fontSize = 13.sp,
                    color = AmaoColors.InkSoft,
                )
            }
        }
        item {
            GlassCard(alpha = 0.72f) {
                Text("数据仅保存在本机，不联网、不上传。", fontSize = 12.sp, color = AmaoColors.InkSoft)
            }
        }
    }
}
