import com.android.ide.common.vectordrawable.Svg2Vector
import java.awt.Color
import java.awt.Font
import java.awt.RenderingHints
import java.awt.image.BufferedImage
import javax.imageio.ImageIO
import org.gradle.api.DefaultTask
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.file.RegularFileProperty
import org.gradle.api.tasks.InputDirectory
import org.gradle.api.tasks.InputFile
import org.gradle.api.tasks.OutputDirectory
import org.gradle.api.tasks.PathSensitive
import org.gradle.api.tasks.PathSensitivity
import org.gradle.api.tasks.TaskAction

plugins {
    id("com.android.application") version "8.11.1"
    id("org.jetbrains.kotlin.android") version "2.2.0"
    id("org.jetbrains.kotlin.plugin.compose") version "2.2.0"
}

val developmentDebugging = providers.gradleProperty("storyteller.debugBuild")
    .map(String::toBoolean).getOrElse(false)

val defaultAppIdSuffix = ".dev3"
val appIdSuffix = System.getenv("STORYTELLER_ANDROID_APP_ID_SUFFIX") ?: defaultAppIdSuffix

// Release pipelines derive both from the tag and the pipeline; Google Play
// rejects a versionCode it has already seen.
val appVersionCode = System.getenv("STORYTELLER_ANDROID_VERSION_CODE")?.toInt() ?: 1
val appVersionName = System.getenv("STORYTELLER_ANDROID_VERSION_NAME") ?: "0.1"

val ciSigningKeystorePath = System.getenv("ANDROID_SIGNING_KEYSTORE_PATH")
val ciSigningStorePassword = System.getenv("ANDROID_SIGNING_STORE_PASSWORD")
val ciSigningKeyAlias = System.getenv("ANDROID_SIGNING_KEY_ALIAS")
val ciSigningKeyPassword = System.getenv("ANDROID_SIGNING_KEY_PASSWORD")

android {
    namespace = "dev.smoores.storyteller"
    compileSdk = 36
    ndkVersion = "27.1.12297006"

    defaultConfig {
        applicationId = "dev.smoores.Storyteller"
        minSdk = 28
        targetSdk = 36
        versionCode = appVersionCode
        versionName = appVersionName
        manifestPlaceholders["appLabel"] = "Storyteller v3"
        ndk {
            abiFilters += "arm64-v8a"
        }
    }

    buildTypes {
        getByName("release") {
            // The release build ships as dev.smoores.Storyteller and replaces
            // the v2 app in place, so it drops the "v3" label.
            manifestPlaceholders["appLabel"] = "Storyteller"
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
        getByName("debug") {
            // Keeps debug installs from colliding with the store app or the v2
            // app's .dev builds, which share the dev.smoores.Storyteller namespace.
            applicationIdSuffix = appIdSuffix
            if (appIdSuffix != defaultAppIdSuffix) {
                manifestPlaceholders["appLabel"] = "Storyteller v3 (${appIdSuffix.removePrefix(".")})"
            }
            isDebuggable = developmentDebugging
            isJniDebuggable = developmentDebugging
            isMinifyEnabled = !developmentDebugging
            isShrinkResources = !developmentDebugging
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    if (ciSigningKeystorePath != null) {
        signingConfigs {
            create("ci") {
                storeFile = file(ciSigningKeystorePath)
                storePassword = requireNotNull(ciSigningStorePassword) {
                    "ANDROID_SIGNING_STORE_PASSWORD is required when CI signing is enabled"
                }
                keyAlias = requireNotNull(ciSigningKeyAlias) {
                    "ANDROID_SIGNING_KEY_ALIAS is required when CI signing is enabled"
                }
                keyPassword = requireNotNull(ciSigningKeyPassword) {
                    "ANDROID_SIGNING_KEY_PASSWORD is required when CI signing is enabled"
                }
            }
        }
        buildTypes {
            getByName("debug") {
                signingConfig = signingConfigs.getByName("ci")
            }
            // Without the signing variables, assembleRelease produces
            // app-release-unsigned.apk.
            getByName("release") {
                signingConfig = signingConfigs.getByName("ci")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
    }

    sourceSets {
        getByName("main") {
            java.srcDirs(
                // jextract-generated bindings for the StorytellerAndroidBridge Swift module
                "../swift/.build/plugins/outputs/swift/StorytellerAndroidBridge/destination/JExtractSwiftPlugin/src/generated/java",
            )
        }
    }
}

abstract class GenerateSharedResources : DefaultTask() {
    @get:InputFile
    abstract val appIcon: RegularFileProperty

    @get:InputFile
    abstract val adaptiveIconForeground: RegularFileProperty

    @get:InputFile
    abstract val readaloudIcon: RegularFileProperty

    @get:InputFile
    abstract val youngSerifFont: RegularFileProperty

    @get:OutputDirectory
    abstract val outputDirectory: DirectoryProperty

    @TaskAction
    fun generate() {
        // Clear outputs from earlier versions of this task, such as the
        // full-size icons it used to copy into density-less folders.
        outputDirectory.get().asFile.deleteRecursively()

        // The source icons are 1024–2048px, 16 bits per channel. Unscaled in a
        // density-less folder, Android treats them as mdpi and scales them up
        // further on load, and System UI decodes the app icon for every update
        // of the app's notifications. So render each density at its real size:
        // 48dp for the legacy icon, 108dp for the adaptive foreground layer.
        val appIconSource = ImageIO.read(appIcon.get().asFile)
        val foregroundSource = ImageIO.read(adaptiveIconForeground.get().asFile)
        for ((qualifier, scale) in iconDensities) {
            writeIcon(appIconSource, (48 * scale).toInt(), "mipmap-$qualifier/app_icon.png")
            writeIcon(
                foregroundSource,
                (108 * scale).toInt(),
                "drawable-$qualifier/app_icon_foreground.png",
            )
        }

        val iconOutput = outputDirectory.file("drawable/ic_readaloud.xml").get().asFile
        iconOutput.parentFile.mkdirs()
        iconOutput.outputStream().use { stream ->
            val errors = Svg2Vector.parseSvgToXml(readaloudIcon.get().asFile.toPath(), stream)
            check(errors.isBlank()) { errors }
        }

        val fontOutput = outputDirectory.file("font/young_serif.ttf").get().asFile
        fontOutput.parentFile.mkdirs()
        youngSerifFont.get().asFile.copyTo(fontOutput, overwrite = true)
    }

    private val iconDensities = linkedMapOf(
        "mdpi" to 1.0,
        "hdpi" to 1.5,
        "xhdpi" to 2.0,
        "xxhdpi" to 3.0,
        "xxxhdpi" to 4.0,
    )

    private fun writeIcon(source: BufferedImage, sizePixels: Int, path: String) {
        val file = outputDirectory.file(path).get().asFile
        file.parentFile.mkdirs()
        ImageIO.write(scaled(source, sizePixels), "png", file)
    }

    /** Halves repeatedly before the last step, so a large downscale stays smooth. */
    private fun scaled(source: BufferedImage, sizePixels: Int): BufferedImage {
        var image = source
        do {
            val next = maxOf(sizePixels, image.width / 2)
            val target = BufferedImage(next, next, BufferedImage.TYPE_INT_ARGB)
            val graphics = target.createGraphics()
            graphics.setRenderingHint(
                RenderingHints.KEY_INTERPOLATION,
                RenderingHints.VALUE_INTERPOLATION_BICUBIC,
            )
            graphics.setRenderingHint(
                RenderingHints.KEY_RENDERING,
                RenderingHints.VALUE_RENDER_QUALITY,
            )
            graphics.drawImage(image, 0, 0, next, next, null)
            graphics.dispose()
            image = target
        } while (image.width > sizePixels)
        return image
    }
}

/**
 * Stages the shared reader web stack (foliate_wrap.html, FoliateManager.js,
 * foliate-js, ...) from the common core into APK assets under reader/, where
 * WebViewAssetLoader serves it at https://appassets.androidplatform.net/reader/.
 * Also stages the bundled reader fonts under reader-fonts/, extracted to
 * filesDir at startup for Swift CustomFontsActor (Bundle.module is
 * unavailable on Android).
 */
abstract class GenerateReaderAssets : DefaultTask() {
    @get:InputDirectory
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val webResources: DirectoryProperty

    @get:InputDirectory
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val readerFonts: DirectoryProperty

    @get:OutputDirectory
    abstract val outputDirectory: DirectoryProperty

    @TaskAction
    fun generate() {
        val fontsOutput = outputDirectory.dir("reader-fonts").get().asFile
        fontsOutput.deleteRecursively()
        fontsOutput.mkdirs()
        readerFonts.get().asFile.listFiles()
            .orEmpty()
            .filter { it.isFile && it.extension.lowercase() in setOf("ttf", "otf") }
            .forEach { it.copyTo(fontsOutput.resolve(it.name), overwrite = true) }

        val source = webResources.get().asFile
        val output = outputDirectory.dir("reader").get().asFile
        output.deleteRecursively()
        val excludedNames = setOf(
            ".git",
            ".github",
            ".gitattributes",
            ".gitignore",
            "rollup",
            "tests",
            "node_modules",
            "package.json",
            "package-lock.json",
            "rollup.config.js",
            "eslint.config.js",
        )
        source.walkTopDown()
            .onEnter { it.name !in excludedNames }
            .filter { it.isFile && it.name !in excludedNames }
            .forEach { file ->
                val target = output.resolve(file.relativeTo(source).path)
                target.parentFile.mkdirs()
                file.copyTo(target, overwrite = true)
            }
    }
}

/**
 * Renders the playback speed badges Android Auto shows on the cycle-speed
 * button, one per rate the app can reach: the phone slider's 0.05 grid plus
 * the 5x cycle step. Generated at build time so no rasterized assets live in
 * the repository.
 */
abstract class GeneratePlaybackSpeedIcons : DefaultTask() {
    @get:OutputDirectory
    abstract val outputDirectory: DirectoryProperty

    @TaskAction
    fun generate() {
        val densities = linkedMapOf(
            "mdpi" to 48,
            "hdpi" to 72,
            "xhdpi" to 96,
            "xxhdpi" to 144,
            "xxxhdpi" to 192,
        )
        val rateHundredths = (50..300 step 5) + 500

        for (hundredths in rateHundredths) {
            for ((qualifier, sizePixels) in densities) {
                val file = outputDirectory
                    .file("drawable-$qualifier/${resourceName(hundredths)}.png")
                    .get()
                    .asFile
                file.parentFile.mkdirs()
                ImageIO.write(renderBadge(label(hundredths), sizePixels), "png", file)
            }
        }

        val valuesFile = outputDirectory.file("values/speed_icons.xml").get().asFile
        valuesFile.parentFile.mkdirs()
        valuesFile.writeText(
            buildString {
                appendLine("""<?xml version="1.0" encoding="utf-8"?>""")
                appendLine("<resources>")
                appendLine("""    <integer-array name="speed_icon_hundredths">""")
                rateHundredths.forEach { appendLine("        <item>$it</item>") }
                appendLine("    </integer-array>")
                appendLine("""    <array name="speed_icon_drawables">""")
                rateHundredths.forEach {
                    appendLine("        <item>@drawable/${resourceName(it)}</item>")
                }
                appendLine("    </array>")
                appendLine("</resources>")
            },
        )
    }

    private fun label(hundredths: Int): String {
        val whole = hundredths / 100
        val fraction = hundredths % 100
        return when {
            fraction == 0 -> "${whole}x"
            fraction % 10 == 0 -> "$whole.${fraction / 10}x"
            else -> "$whole.${"%02d".format(fraction)}x"
        }
    }

    private fun resourceName(hundredths: Int): String =
        "speed_" + label(hundredths).removeSuffix("x").replace('.', '_')

    private fun renderBadge(text: String, sizePixels: Int): BufferedImage {
        val image = BufferedImage(sizePixels, sizePixels, BufferedImage.TYPE_INT_ARGB)
        val graphics = image.createGraphics()
        graphics.setRenderingHint(
            RenderingHints.KEY_ANTIALIASING,
            RenderingHints.VALUE_ANTIALIAS_ON,
        )
        graphics.setRenderingHint(
            RenderingHints.KEY_TEXT_ANTIALIASING,
            RenderingHints.VALUE_TEXT_ANTIALIAS_ON,
        )
        graphics.setRenderingHint(
            RenderingHints.KEY_FRACTIONALMETRICS,
            RenderingHints.VALUE_FRACTIONALMETRICS_ON,
        )
        val context = graphics.fontRenderContext
        val baseFont = Font(Font.SANS_SERIF, Font.BOLD, 100)
        val probe = baseFont.createGlyphVector(context, text).visualBounds
        val scale = minOf(
            sizePixels * 0.94 / probe.width,
            sizePixels * 0.42 / probe.height,
        )
        val glyphs = baseFont
            .deriveFont((100 * scale).toFloat())
            .createGlyphVector(context, text)
        val bounds = glyphs.visualBounds
        graphics.color = Color.WHITE
        graphics.drawGlyphVector(
            glyphs,
            ((sizePixels - bounds.width) / 2 - bounds.x).toFloat(),
            ((sizePixels - bounds.height) / 2 - bounds.y).toFloat(),
        )
        graphics.dispose()
        return image
    }
}

val generateSharedResources = tasks.register<GenerateSharedResources>("generateSharedResources") {
    appIcon.set(
        rootProject.layout.projectDirectory.file(
            "generated/app_icon.png"
        )
    )
    adaptiveIconForeground.set(
        rootProject.layout.projectDirectory.file(
            "generated/icon_android_foreground.png"
        )
    )
    readaloudIcon.set(
        rootProject.layout.projectDirectory.file(
            "../XCodeApps/Assets.xcassets/readalong.imageset/readaloud.svg"
        )
    )
    youngSerifFont.set(
        rootProject.layout.projectDirectory.file(
            "../../../libraries/StorytellerKit/Sources/Kit/Resources/assets/fonts/YoungSerif.ttf"
        )
    )
}

val generatePlaybackSpeedIcons =
    tasks.register<GeneratePlaybackSpeedIcons>("generatePlaybackSpeedIcons")

val generateReaderAssets = tasks.register<GenerateReaderAssets>("generateReaderAssets") {
    webResources.set(
        rootProject.layout.projectDirectory.dir(
            "../../../libraries/StorytellerKit/Sources/Kit/Resources/WebResources"
        )
    )
    readerFonts.set(
        rootProject.layout.projectDirectory.dir(
            "../../../libraries/StorytellerKit/Sources/Kit/Resources/assets/fonts"
        )
    )
}

androidComponents {
    onVariants { variant ->
        variant.sources.res?.addGeneratedSourceDirectory(
            generateSharedResources,
            GenerateSharedResources::outputDirectory,
        )
        variant.sources.res?.addGeneratedSourceDirectory(
            generatePlaybackSpeedIcons,
            GeneratePlaybackSpeedIcons::outputDirectory,
        )
        variant.sources.assets?.addGeneratedSourceDirectory(
            generateReaderAssets,
            GenerateReaderAssets::outputDirectory,
        )
    }
}

dependencies {
    val media3Version = "1.10.1"

    // swift-java's Java runtime (org.swift.swiftkit.core), built from the
    // resolved swift-java checkout by scripts/androidbuild. Consumed as a jar
    // because its sources reference jdk.jfr, which android.jar lacks.
    implementation(files("libs/swiftkit-core.jar"))
    implementation(files("prebuilt/media3-decoder-opus-$media3Version.aar"))
    implementation("androidx.media3:media3-common:$media3Version")
    implementation("androidx.media3:media3-exoplayer:$media3Version")
    implementation("androidx.media3:media3-session:$media3Version")
    implementation(platform("androidx.compose:compose-bom:2025.06.01"))
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.browser:browser:1.8.0")
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.compose.material:material-icons-core")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.9.1")
    if (developmentDebugging) {
        debugImplementation("androidx.compose.ui:ui-tooling")
    }
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.16")
}
