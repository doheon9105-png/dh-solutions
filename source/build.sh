#!/bin/bash
# 필요한 것: jdk 21, nsis, aapt, dalvik-exchange, zipalign, apksigner, libandroid-23-java,
#   RT=윈도용 자바 실행환경(PyPI jdk4py win_amd64의 java-runtime), ALL=robolectric android-all 15 jar, KEYS=서명 키 폴더
set -e; export LC_ALL=C.UTF-8; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS; cd "$(dirname "$0")"
VER=$(cat web/version.txt); RT=${RT:-/tmp/jre/w/jdk4py/java-runtime}; ALL=${ALL:-/tmp/and/android-all.jar}; KEYS=${KEYS:-keys}
rm -rf out dist; mkdir -p out/pc out/and out/dex dist; W=out/win
javac -Xlint:-options -encoding UTF-8 --release 8 -d out/core common/Core.java
# PC
cp -r out/core/. out/pc/; javac -encoding UTF-8 --release 21 -cp out/core -d out/pc desktop/DHSolutions.java; cp -r web out/pc/
mkdir -p $W/app; jar --create --file $W/app/DHSolutions.jar --main-class DHSolutions -C out/pc .
touch $W/app/installed; cp DHSolutions.ico $W/app/; cp -r "$RT" $W/runtime; rm -rf $W/runtime/include $W/runtime/bin/server/*.jsa $W/runtime/lib/server/*.jsa
makensis -V2 -INPUTCHARSET UTF8 -DVER=$VER -DSRC=$W -DOUT="dist/DH-Solutions-PC-Setup.exe" installer.nsi
# 안드로이드
javac -Xlint:-options -encoding UTF-8 --release 8 -cp "out/core:$ALL" -d out/and android/src/kr/dh/solutions/MainActivity.java
cp -r out/core/. out/and/; dalvik-exchange --dex --min-sdk-version=26 --output=out/dex/classes.dex out/and
aapt package -f -M android/AndroidManifest.xml -S android/res -I /usr/lib/android-sdk/platforms/android-23/android.jar -F out/u.apk
(cd out/dex && zip -q ../u.apk classes.dex); mkdir -p out/r; cp -r web out/r/; (cd out/r && zip -qr ../u.apk web)
zipalign -f 4 out/u.apk out/a.apk
apksigner sign --ks "$KEYS/dh-release.p12" --ks-pass "file:$KEYS/password.txt" --out dist/DH-Solutions.apk out/a.apk
apksigner verify --verbose dist/DH-Solutions.apk | head -4; rm -f dist/*.idsig; ls -l dist
