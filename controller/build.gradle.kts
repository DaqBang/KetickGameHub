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
    namespace = "com.ketick.gamehub.controller"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.ketick.gamehub.controller"
        minSdk = 23
        targetSdk = 34
        versionCode = 3
        versionName = "0.2.1"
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

// Fail closed when packaging release artifacts without private signing configuration.
tasks.configureEach {
    if (name == "assembleRelease" || name == "bundleRelease" || name == "packageRelease" || name == "packageReleaseBundle") {
        doFirst { check(hasReleaseSigning) { "Production signing environment is required" } }
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.11.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}
