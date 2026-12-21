plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.ketick.gamehub.controller"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.ketick.gamehub.controller"
        minSdk = 23
        targetSdk = 34
        versionCode = 2
        versionName = "0.2.0"
    }

    // Keystore tetap supaya APK baru boleh install atas APK lama (tak perlu uninstall).
    signingConfigs {
        create("fixed") {
            storeFile = rootProject.file("keystore/gamehub.keystore")
            storePassword = "android"
            keyAlias = "gamehub"
            keyPassword = "android"
        }
    }

    buildTypes {
        getByName("debug") {
            signingConfig = signingConfigs.getByName("fixed")
        }
        getByName("release") {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("fixed")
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

dependencies {
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}
