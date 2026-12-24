import java.security.KeyStore
import java.security.PrivateKey
import java.security.MessageDigest
import java.security.cert.X509Certificate

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val releaseStore = System.getenv("KETICK_KEYSTORE")
val releaseStorePassword = System.getenv("KETICK_STORE_PASSWORD")
val releaseAlias = System.getenv("KETICK_KEY_ALIAS")
val releaseKeyPassword = System.getenv("KETICK_KEY_PASSWORD")
val hasReleaseSigning = listOf(releaseStore, releaseStorePassword, releaseAlias, releaseKeyPassword).all { !it.isNullOrBlank() }

android {
    sourceSets["main"].java.srcDir("../shared/src/main/java")
    packaging.jniLibs.useLegacyPackaging = true
    namespace = "com.ketick.gamehub.tv"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.ketick.gamehub.tv"
        minSdk = 23
        targetSdk = 34
        versionCode = 16
        versionName = "0.3.4"
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("production") {
                storeFile = rootProject.file(requireNotNull(releaseStore))
                storePassword = releaseStorePassword
                keyAlias = releaseAlias
                keyPassword = releaseKeyPassword
            }
        }
    }
    buildTypes {
        getByName("debug") {
            applicationIdSuffix = ".dev"
            versionNameSuffix = "-dev"
        }
        getByName("release") {
            isMinifyEnabled = false
            if (hasReleaseSigning) signingConfig = signingConfigs.getByName("production")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

// Verify the private key before any release build or packaging task.
val verifyProductionSigning = tasks.register("verifyProductionSigning") {
    doLast {
        check(hasReleaseSigning) { "Production signing environment is required" }
        val file = rootProject.file(requireNotNull(releaseStore)).canonicalFile
        check(file.isFile && !file.toPath().startsWith(rootProject.rootDir.canonicalFile.toPath())) {
            "Production keystore must be an existing file outside the repository"
        }
        val storePass = requireNotNull(releaseStorePassword).toCharArray()
        val keyPass = requireNotNull(releaseKeyPassword).toCharArray()
        try {
            val store = KeyStore.getInstance(file, storePass)
            val alias = requireNotNull(releaseAlias)
            check(store.isKeyEntry(alias) && store.getKey(alias, keyPass) is PrivateKey) {
                "Production signing alias must contain a private key"
            }
            val cert = store.getCertificate(alias) as? X509Certificate
                ?: error("Production signing certificate must be X.509")
            cert.checkValidity()
            val fingerprint = MessageDigest.getInstance("SHA-256").digest(cert.encoded)
                .joinToString(":") { "%02X".format(it.toInt() and 0xff) }
            logger.lifecycle("Production certificate SHA-256: $fingerprint")
        } finally {
            storePass.fill('\u0000')
            keyPass.fill('\u0000')
        }
    }
}
tasks.configureEach {
    if (name in setOf("preReleaseBuild", "validateSigningRelease", "assembleRelease", "bundleRelease",
            "packageRelease", "packageReleaseBundle", "signReleaseBundle")) {
        dependsOn(verifyProductionSigning)
    }
}

dependencies {
    implementation("androidx.fragment:fragment:1.7.1")
    implementation("org.godotengine:godot:4.4.1.stable")
    implementation("com.google.zxing:core:3.5.3")
    testImplementation("junit:junit:4.13.2")
    implementation("androidx.webkit:webkit:1.11.0")
    implementation("org.java-websocket:Java-WebSocket:1.5.6")
}

// Package the shared touch UI without the APK entry point or development transport.
val browserAssets = tasks.register<Sync>("browserAssets") {
    into(layout.buildDirectory.dir("generated/joinAssets"))
    from("../controller/src/main/assets/ctrl") {
        include("input.js", "motion.js", "smart.js", "kart.js", "club.js", "ctrl.js", "ar.js", "carar.js", "ctrl.css", "mobile.css", "smart.css")
        into("join")
    }
}
android.sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/joinAssets"))
tasks.named("preBuild") { dependsOn(browserAssets) }

// The live browser suite depends on the local browser engines and the test network.
tasks.withType<Test>().configureEach {
    if (System.getenv("KETICK_PYTHON") != null) outputs.upToDateWhen { false }
}

// Raw text resources need no editor import or export template. Never ship .godot or test scripts.
val arenaAssets = tasks.register<Sync>("arenaAssets") {
    from("../godot") { include("project.godot", "arena.tscn", "arena.gd", "kart.gd", "race.gd", "race_hud.gd", "club.gd", "sports.gd", "club_hud.gd", "GODOT-LICENSE.txt", "GODOT-COPYRIGHT.txt") }
    into(layout.buildDirectory.dir("generated/arenaAssets"))
}
android.sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/arenaAssets"))
tasks.named("preBuild") { dependsOn(arenaAssets) }
