package com.amao.daily

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** 自绘治愈系校车背景（矢量，不依赖第三方版权图片），风格呼应参考图。 */
@Composable
fun BusBackdrop(modifier: Modifier = Modifier) {
    Box(modifier = modifier.fillMaxSize()) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            drawRect(
                brush = Brush.verticalGradient(listOf(AmaoColors.SkyTop, AmaoColors.SkyBottom, Color(0xFFF3FAFD))),
                size = size,
            )
            // 云朵
            cloud(w * 0.12f, h * 0.16f, 1.0f)
            cloud(w * 0.78f, h * 0.10f, 0.75f)
            cloud(w * 0.55f, h * 0.28f, 0.55f)
            // 草地与公路
            val grassTop = h * 0.72f
            drawRect(color = AmaoColors.Grass.copy(alpha = 0.55f), topLeft = Offset(0f, grassTop), size = Size(w, h - grassTop))
            drawRect(color = Color(0xFFE9E4D6).copy(alpha = 0.65f), topLeft = Offset(0f, h * 0.86f), size = Size(w, h * 0.14f))

            // 校车主体
            val busLeft = w * 0.14f
            val busTop = h * 0.48f
            val busW = w * 0.72f
            val busH = h * 0.26f
            drawRoundRect(
                color = AmaoColors.BusYellow.copy(alpha = 0.92f),
                topLeft = Offset(busLeft, busTop),
                size = Size(busW, busH),
                cornerRadius = androidx.compose.ui.geometry.CornerRadius(26f, 26f),
            )
            // 车顶牌
            drawRoundRect(
                color = Color(0xFFFFFFFF).copy(alpha = 0.9f),
                topLeft = Offset(busLeft + busW * 0.16f, busTop - 30f),
                size = Size(busW * 0.68f, 34f),
                cornerRadius = androidx.compose.ui.geometry.CornerRadius(10f, 10f),
            )
            // 车窗
            val winTop = busTop + busH * 0.16f
            val winH = busH * 0.38f
            for (i in 0..2) {
                drawRoundRect(
                    color = Color(0xFFEAF8FF).copy(alpha = 0.95f),
                    topLeft = Offset(busLeft + busW * (0.08f + i * 0.29f), winTop),
                    size = Size(busW * 0.25f, winH),
                    cornerRadius = androidx.compose.ui.geometry.CornerRadius(12f, 12f),
                )
            }
            // 车身腰线
            drawRect(
                color = AmaoColors.BusOrange.copy(alpha = 0.6f),
                topLeft = Offset(busLeft, busTop + busH * 0.68f),
                size = Size(busW, 10f),
            )
            // 车轮
            val wheelR = 34f
            val leftWheel = Offset(busLeft + busW * 0.22f, busTop + busH + 4f)
            val rightWheel = Offset(busLeft + busW * 0.78f, busTop + busH + 4f)
            drawCircle(Color(0xFF5B5752), wheelR, leftWheel)
            drawCircle(Color(0xFF5B5752), wheelR, rightWheel)
            drawCircle(Color(0xFFF5F1E8), wheelR * 0.45f, leftWheel)
            drawCircle(Color(0xFFF5F1E8), wheelR * 0.45f, rightWheel)
        }
        Text(
            "SCHOOL BUS",
            modifier = Modifier
                .align(Alignment.CenterStart)
                .offset(x = 112.dp, y = 148.dp)
                .alpha(0.85f),
            color = Color(0xFFE08E8E),
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 2.sp,
        )
    }
}

private fun DrawScope.cloud(cx: Float, cy: Float, scale: Float) {
    val c = Color.White.copy(alpha = 0.55f)
    val r = 42f * scale
    drawCircle(c, r, Offset(cx, cy))
    drawCircle(c, r * 0.75f, Offset(cx + r * 0.8f, cy - r * 0.25f))
    drawCircle(c, r * 0.65f, Offset(cx - r * 0.85f, cy + r * 0.12f))
    drawRect(c, topLeft = Offset(cx - r, cy), size = Size(r * 2.1f, r * 0.8f))
}

/** 装饰小树叶，点缀在卡片之间。 */
@Composable
fun LeafDecor(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val path = Path().apply {
            moveTo(0f, size.height)
            quadraticBezierTo(size.width * 0.2f, 0f, size.width, size.height * 0.2f)
            quadraticBezierTo(size.width * 0.6f, size.height, 0f, size.height)
            close()
        }
        drawPath(path, Color(0xFFA9D8A0).copy(alpha = 0.7f))
    }
}
