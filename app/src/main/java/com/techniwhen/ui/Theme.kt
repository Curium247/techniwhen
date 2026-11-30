package com.techniwhen.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import com.techniwhen.data.AppThemeOption
import com.techniwhen.data.ChangeType

@Immutable
data class TechniPalette(
    val option: AppThemeOption,
    val isDark: Boolean,
    val background: Color,
    val topBar: Color,
    val surface: Color,
    val card: Color,
    val cardElevated: Color,
    val cardBorder: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val accent: Color,
    val accentOn: Color,
    val accentContainer: Color,
    val cancelFg: Color,
    val cancelBg: Color,
    val subFg: Color,
    val subBg: Color,
    val examFg: Color,
    val examBg: Color,
    val eventFg: Color,
    val eventBg: Color,
    val remoteFg: Color,
    val remoteBg: Color,
    val offlineFg: Color,
    val offlineBg: Color
)

fun paletteForTheme(option: AppThemeOption): TechniPalette = when (option) {
    AppThemeOption.BLACK -> TechniPalette(
        option = option,
        isDark = true,
        background = Color(0xFF000000),
        topBar = Color(0xFF080A0F),
        surface = Color(0xFF0B0E14),
        card = Color(0xFF121620),
        cardElevated = Color(0xFF1A202E),
        cardBorder = Color(0xFF252D3F),
        textPrimary = Color(0xFFF5F8FC),
        textSecondary = Color(0xFFB0BCCB),
        textMuted = Color(0xFF7B8798),
        accent = Color(0xFF4CC2FF),
        accentOn = Color(0xFF001E30),
        accentContainer = Color(0xFF102A3F),
        cancelFg = Color(0xFFFF6B81),
        cancelBg = Color(0xFF2D1219),
        subFg = Color(0xFF4ADE80),
        subBg = Color(0xFF0F291E),
        examFg = Color(0xFFFBBF24),
        examBg = Color(0xFF2E220D),
        eventFg = Color(0xFFC084FC),
        eventBg = Color(0xFF241634),
        remoteFg = Color(0xFF38BDF8),
        remoteBg = Color(0xFF0F2537),
        offlineFg = Color(0xFFFCA5A5),
        offlineBg = Color(0xFF2A1215)
    )

    AppThemeOption.WHITE -> TechniPalette(
        option = option,
        isDark = false,
        background = Color(0xFFF4F8FC),
        topBar = Color(0xFFFFFFFF),
        surface = Color(0xFFFFFFFF),
        card = Color(0xFFFFFFFF),
        cardElevated = Color(0xFFEAF3FB),
        cardBorder = Color(0xFFD6E4F0),
        textPrimary = Color(0xFF0F172A),
        textSecondary = Color(0xFF475569),
        textMuted = Color(0xFF64748B),
        accent = Color(0xFF1982D6),
        accentOn = Color(0xFFFFFFFF),
        accentContainer = Color(0xFFDDF0FF),
        cancelFg = Color(0xFFDC2626),
        cancelBg = Color(0xFFFEE2E2),
        subFg = Color(0xFF15803D),
        subBg = Color(0xFFDCFCE7),
        examFg = Color(0xFFB45309),
        examBg = Color(0xFFFEF3C7),
        eventFg = Color(0xFF6D28D9),
        eventBg = Color(0xFFEDE9FE),
        remoteFg = Color(0xFF0369A1),
        remoteBg = Color(0xFFE0F2FE),
        offlineFg = Color(0xFFB91C1C),
        offlineBg = Color(0xFFFEE2E2)
    )

    AppThemeOption.CATPPUCCIN_LATTE -> TechniPalette(
        option = option,
        isDark = false,
        background = Color(0xFFEFF1F5),
        topBar = Color(0xFFE6E9EF),
        surface = Color(0xFFE6E9EF),
        card = Color(0xFFFFFFFF),
        cardElevated = Color(0xFFCCD0DA),
        cardBorder = Color(0xFFBCC0CC),
        textPrimary = Color(0xFF4C4F69),
        textSecondary = Color(0xFF5C5F77),
        textMuted = Color(0xFF6C6F85),
        accent = Color(0xFF1E66F5),
        accentOn = Color(0xFFFFFFFF),
        accentContainer = Color(0xFFD6E2FF),
        cancelFg = Color(0xFFD20F39),
        cancelBg = Color(0xFFFAD8DF),
        subFg = Color(0xFF40A02B),
        subBg = Color(0xFFDEF3D9),
        examFg = Color(0xFFDF8E1D),
        examBg = Color(0xFFFAECD2),
        eventFg = Color(0xFF8839EF),
        eventBg = Color(0xFFEADCF8),
        remoteFg = Color(0xFF04A5E5),
        remoteBg = Color(0xFFD5F0FA),
        offlineFg = Color(0xFFD20F39),
        offlineBg = Color(0xFFFAD8DF)
    )

    AppThemeOption.CATPPUCCIN_FRAPPE -> TechniPalette(
        option = option,
        isDark = true,
        background = Color(0xFF303446),
        topBar = Color(0xFF292C3C),
        surface = Color(0xFF292C3C),
        card = Color(0xFF3B4056),
        cardElevated = Color(0xFF414559),
        cardBorder = Color(0xFF51576D),
        textPrimary = Color(0xFFC6D0F5),
        textSecondary = Color(0xFFB5BFE2),
        textMuted = Color(0xFF949CBB),
        accent = Color(0xFF8CAAEE),
        accentOn = Color(0xFF232634),
        accentContainer = Color(0xFF3E4A6B),
        cancelFg = Color(0xFFE78284),
        cancelBg = Color(0xFF4B333D),
        subFg = Color(0xFFA6D189),
        subBg = Color(0xFF39493E),
        examFg = Color(0xFFEF9F76),
        examBg = Color(0xFF4D403D),
        eventFg = Color(0xFFCA9EE6),
        eventBg = Color(0xFF453B56),
        remoteFg = Color(0xFF85C1DC),
        remoteBg = Color(0xFF354857),
        offlineFg = Color(0xFFE78284),
        offlineBg = Color(0xFF4B333D)
    )

    AppThemeOption.CATPPUCCIN_MACCHIATO -> TechniPalette(
        option = option,
        isDark = true,
        background = Color(0xFF24273A),
        topBar = Color(0xFF1E2030),
        surface = Color(0xFF1E2030),
        card = Color(0xFF30344C),
        cardElevated = Color(0xFF363A4F),
        cardBorder = Color(0xFF494D64),
        textPrimary = Color(0xFFCAD3F5),
        textSecondary = Color(0xFFB8C0E0),
        textMuted = Color(0xFF939AB7),
        accent = Color(0xFF8AADF4),
        accentOn = Color(0xFF181926),
        accentContainer = Color(0xFF344162),
        cancelFg = Color(0xFFED8796),
        cancelBg = Color(0xFF442835),
        subFg = Color(0xFFA6DA95),
        subBg = Color(0xFF2D3F34),
        examFg = Color(0xFFF5A97F),
        examBg = Color(0xFF463532),
        eventFg = Color(0xFFC6A0F6),
        eventBg = Color(0xFF3C3152),
        remoteFg = Color(0xFF7DC4E4),
        remoteBg = Color(0xFF2B3E4E),
        offlineFg = Color(0xFFED8796),
        offlineBg = Color(0xFF442835)
    )

    AppThemeOption.CATPPUCCIN_MOCHA -> TechniPalette(
        option = option,
        isDark = true,
        background = Color(0xFF1E1E2E),
        topBar = Color(0xFF181825),
        surface = Color(0xFF181825),
        card = Color(0xFF28283D),
        cardElevated = Color(0xFF313244),
        cardBorder = Color(0xFF45475A),
        textPrimary = Color(0xFFCDD6F4),
        textSecondary = Color(0xFFBAC2DE),
        textMuted = Color(0xFF9399B2),
        accent = Color(0xFF89B4FA),
        accentOn = Color(0xFF11111B),
        accentContainer = Color(0xFF2E3B59),
        cancelFg = Color(0xFFF38BA8),
        cancelBg = Color(0xFF3F2331),
        subFg = Color(0xFFA6E3A1),
        subBg = Color(0xFF26392D),
        examFg = Color(0xFFFAB387),
        examBg = Color(0xFF42302B),
        eventFg = Color(0xFFCBA6F7),
        eventBg = Color(0xFF372C4C),
        remoteFg = Color(0xFF74C7EC),
        remoteBg = Color(0xFF243848),
        offlineFg = Color(0xFFF38BA8),
        offlineBg = Color(0xFF3F2331)
    )
}

val LocalTechniPalette = staticCompositionLocalOf {
    paletteForTheme(AppThemeOption.CATPPUCCIN_MOCHA)
}

data class BadgeStyle(
    val labelHe: String,
    val fg: Color,
    val bg: Color
)

fun TechniPalette.badgeForChangeType(type: ChangeType): BadgeStyle = when (type) {
    ChangeType.CANCELLATION -> BadgeStyle("ביטול שיעור", cancelFg, cancelBg)
    ChangeType.SUBSTITUTION -> BadgeStyle("החלפת מורה", subFg, subBg)
    ChangeType.EXAM -> BadgeStyle("מבחן", examFg, examBg)
    ChangeType.EVENT -> BadgeStyle("אירוע", eventFg, eventBg)
    ChangeType.REMOTE -> BadgeStyle("למידה מרחוק", remoteFg, remoteBg)
    ChangeType.NONE -> BadgeStyle("שיעור רגיל", textSecondary, cardElevated)
}

@Composable
fun TechniWhenTheme(
    themeOption: AppThemeOption,
    content: @Composable () -> Unit
) {
    val palette = paletteForTheme(themeOption)
    val colorScheme = if (palette.isDark) {
        darkColorScheme(
            primary = palette.accent,
            onPrimary = palette.accentOn,
            primaryContainer = palette.accentContainer,
            onPrimaryContainer = palette.textPrimary,
            secondary = palette.subFg,
            background = palette.background,
            onBackground = palette.textPrimary,
            surface = palette.surface,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.card,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.cardBorder,
            error = palette.cancelFg
        )
    } else {
        lightColorScheme(
            primary = palette.accent,
            onPrimary = palette.accentOn,
            primaryContainer = palette.accentContainer,
            onPrimaryContainer = palette.textPrimary,
            secondary = palette.subFg,
            background = palette.background,
            onBackground = palette.textPrimary,
            surface = palette.surface,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.card,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.cardBorder,
            error = palette.cancelFg
        )
    }

    CompositionLocalProvider(
        LocalLayoutDirection provides LayoutDirection.Rtl,
        LocalTechniPalette provides palette
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            content = content
        )
    }
}
