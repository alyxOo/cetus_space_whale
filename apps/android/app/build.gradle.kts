import groovy.json.JsonSlurper

plugins {
    id("com.android.application")
}

// The version comes from the package.json of the game, so there is only one place to change it
val game = JsonSlurper().parse(rootDir.resolve("../../package.json")) as Map<*, *>
val version = game["version"] as String
val (major, minor, patch) = version.split(".").map { it.toInt() }

// The key belongs to whoever releases the app and never into the repository, see docs/releasing.md
val keyFile: String? = System.getenv("ANDROID_KEY_FILE")

android {
    namespace = "io.github.alyxoo.cetus"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.alyxoo.cetus"
        minSdk = 29
        targetSdk = 36
        versionCode = major * 10000 + minor * 100 + patch
        versionName = version
    }
    // the game itself, made by `npm run build:apps` in the main folder
    sourceSets.named("main") { assets.directories += rootDir.resolve("../web").path }

    signingConfigs {
        if (keyFile != null) {
            create("release") {
                storeFile = file(keyFile)
                storePassword = System.getenv("ANDROID_KEY_PASSWORD")
                keyAlias = "cetus"
                keyPassword = System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        // both are made smaller in the same way, so that a mistake there shows in the trial version as well
        configureEach {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
        }
        release { signingConfig = signingConfigs.findByName("release") }
        debug { applicationIdSuffix = ".trial" }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    lint { abortOnError = true }
}

dependencies {
    implementation("androidx.activity:activity:1.13.0")
    implementation("androidx.webkit:webkit:1.18.0")
}
