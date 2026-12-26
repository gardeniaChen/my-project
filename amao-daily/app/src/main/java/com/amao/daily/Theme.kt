package com.amao.daily

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

object AmaoColors {
    val SkyTop = Color(0xFFC6E8F8)
    val SkyBottom = Color(0xFFE7F6FD)
    val Ink = Color(0xFF334C5A)
    val InkSoft = Color(0xFF6E8A99)
    val Accent = Color(0xFF2FA8CE)
    val AccentSoft = Color(0xFF7BD3EC)
    val Glass = Color(0xFFFFFFFF)
    val GlassBorder = Color(0xB3FFFFFF)
    val BusYellow = Color(0xFFFFE79A)
    val BusOrange = Color(0xFFFFC96B)
    val Grass = Color(0xFFB5DFB0)
    val Pink = Color(0xFFFFD9E4)
}

private val AmaoTypography = Typography(
    headlineMedium = TextStyle(fontSize = 26.sp, fontWeight = FontWeight.ExtraBold, color = AmaoColors.Accent),
    titleLarge = TextStyle(fontSize = 19.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink),
    titleMedium = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = AmaoColors.Ink),
    bodyLarge = TextStyle(fontSize = 14.sp, color = AmaoColors.Ink),
    bodyMedium = TextStyle(fontSize = 12.sp, color = AmaoColors.InkSoft),
    labelMedium = TextStyle(fontSize = 12.sp, color = AmaoColors.InkSoft),
)

@Composable
fun AmaoTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = lightColorScheme(
            primary = AmaoColors.Accent,
            onPrimary = Color.White,
            secondary = AmaoColors.AccentSoft,
            background = AmaoColors.SkyBottom,
            onBackground = AmaoColors.Ink,
            surface = AmaoColors.Glass,
            onSurface = AmaoColors.Ink,
        ),
        typography = AmaoTypography,
        content = content,
    )
}
