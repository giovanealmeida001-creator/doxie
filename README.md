# Doxie

App para aprender inglês um pouco todo dia: textos com narração, aulas de gramática, revisão de palavras, conversa com o Doxie e plano diário guiado.

## Baixar para testar

Os arquivos ficam em **[Releases → latest](../../releases/latest)**.

**Celular (Android 8 ou mais novo)**
1. No celular, baixe `Doxie-celular.apk`.
2. Abra o arquivo. Se o Android pedir, permita "instalar apps desconhecidos" para o navegador.
3. Versões novas instalam por cima, sem perder o progresso.

**PC (Windows 10 ou 11)**
1. Baixe `Doxie-PC-Windows.zip` e extraia numa pasta.
2. Abra `Doxie.exe`. Se o Windows avisar "app não reconhecido", clique em *Mais informações → Executar assim mesmo*.

A conversa com o Doxie e a correção de pronúncia usam o Gemini (Google): cada pessoa cria a sua chave grátis em aistudio.google.com/apikey e cola no app, na aba Falar.

## Como este repositório funciona

- `web/` — o app (o mesmo código no celular e no PC), copiado de `E:\cloud\leitor-ingles` pelo `sync.sh`.
- `app/` — a casca Android: mostra o app num WebView, voz do Android para palavras sem áudio gravado e lembrete diário por notificação.
- `.github/workflows/build.yml` — a cada envio, monta o APK e a versão de Windows (com whisper, ffmpeg e yt-dlp para as Legendas) e publica em *Releases → latest*.
- `doxie-teste.jks` — chave de assinatura **só para testes**. Para a Play Store, criar outra chave e guardá-la fora do repositório.

## Créditos

- Latido do Doxie: "George vuf 1996" (o labrador George), de Broadbeer, domínio público, via Wikimedia Commons: https://commons.wikimedia.org/wiki/File:George_vuf_1996.ogg
