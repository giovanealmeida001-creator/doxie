plugins { id("com.android.application") }

android {
    namespace = "app.doxie"
    compileSdk = 35
    defaultConfig {
        applicationId = "app.doxie"
        minSdk = 26
        targetSdk = 35
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "0.1." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }
    // Chave fixa de TESTE (no repositório privado): cada build nova instala por cima da anterior sem desinstalar
    signingConfigs {
        create("teste") {
            storeFile = rootProject.file("doxie-teste.jks")
            storePassword = "doxieteste"
            keyAlias = "doxie"
            keyPassword = "doxieteste"
        }
    }
    buildTypes {
        release { isMinifyEnabled = false; signingConfig = signingConfigs.getByName("teste") }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    // mp3/webp já são comprimidos; guardar sem compressão deixa o AssetManager abrir direto
    // o app web fica em ../web (mesmo código do PC) + ../extra (ponte de voz do Android)
    sourceSets["main"].assets.srcDirs("../web", "../extra")
    androidResources {
        ignoreAssetsPattern = "!desktop:!tools:!node_modules:!*.log"
        noCompress += listOf("mp3", "webp", "js", "html", "json") }
}
