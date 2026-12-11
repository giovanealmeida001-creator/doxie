#!/bin/sh
# Copia o app de E:\cloud\leitor-ingles para web/ (o que vai no APK e no PC). Rodar antes de cada commit.
set -e
SRC=/e/cloud/leitor-ingles
cd "$(dirname "$0")"
mkdir -p web
for f in index.html icon.png app.js grammar.js passos.js legendas.js video.js filmes.js doxie.js ossos.js falar.js plano.js palavras.js avaliacao.js guia-anim.js tour.js overlay.html; do cp "$SRC/$f" web/; done
for d in desktop grammar passos texts images mascote vendor; do rm -rf "web/$d"; cp -r "$SRC/$d" web/; done
mkdir -p web/tools && cp $SRC/tools/legendas-servidor.mjs $SRC/tools/gerar-audio.mjs $SRC/tools/load-texts.mjs web/tools/
# áudios + marcas de tempo (.json) das aulas; sem arquivos de geração em andamento
rm -rf web/audio
tar -C "$SRC" -cf - --exclude='*.novo.mp3' --exclude='refeitos.json' --exclude='frases.json' audio | tar -C web -xf -
du -sh web
