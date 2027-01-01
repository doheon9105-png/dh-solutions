#!/bin/bash
# 재설치 없는 업데이트 파일 만들기. web/version.txt의 버전을 올린 뒤 실행하면 update/ 에 latest.txt와 web-버전.zip이 생긴다.
# SHELL_NEED: 이 화면이 필요로 하는 본체 번호(Core.SHELL). 본체를 바꿔 재설치가 꼭 필요할 때만 올린다.
set -e; cd "$(dirname "$0")"; KEYS=${KEYS:-keys}; SHELL_NEED=${SHELL_NEED:-1}; OUT=${OUT:-update}; V=$(cat web/version.txt)
rm -rf "$OUT"; mkdir -p "$OUT"; O=$(realpath "$OUT"); (cd web && zip -qrX -D "$O/web-$V.zip" .)
printf 'DH-UPDATE-1\n%s\n%s\n%s\n' "$V" "$SHELL_NEED" "$(sha256sum "$O/web-$V.zip" | cut -d' ' -f1)" > "$O/latest.txt"
SIG=$(openssl dgst -sha256 -sign "$KEYS/update-private.pem" "$O/latest.txt" | base64 -w0); echo "$SIG" >> "$O/latest.txt"; ls -l "$O"
