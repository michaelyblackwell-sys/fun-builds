#!/bin/bash
# Builds Wound Down for this Mac, signs it with your own Apple certificate, puts it in Applications and opens it.
# It uses Xcode's compiler, changes no settings, never asks for an administrator, and touches nothing but its own app.
# Your two times are kept outside the app, so running this again never touches them.

here="$(cd "$(dirname "$0")" && pwd)"
source="$here/Source"
record="$here/Build log.txt"
exec > >(tee "$record") 2>&1

name="Wound Down"
app_id="local.wounddown.app"
widget_id="local.wounddown.app.widget"

stop() { echo; echo "STOPPED: $1"; echo; echo "The file \"Build log.txt\" in this folder has the details."; sleep 0.3; exit 1; }
step() { echo; echo "== $1"; }

step "Checking this Mac"
[ "$(uname)" = "Darwin" ] || stop "This only works on a Mac."
macos="$(sw_vers -productVersion)"
echo "macOS $macos, $(uname -m)"
[ "${macos%%.*}" -ge 15 ] || stop "This needs macOS 15 or later."
[ -f "$source/main.swift" ] || stop "The Source folder isn't beside this file. Keep them together and run it from there."

xcode=""
for try in /Applications/Xcode.app "$HOME/Applications/Xcode.app" $(mdfind "kMDItemCFBundleIdentifier == 'com.apple.dt.Xcode'" 2>/dev/null | tr ' ' '?'); do
  if [ -d "$try/Contents/Developer" ]; then xcode="$try"; break; fi
done
[ -n "$xcode" ] || stop "Xcode isn't in your Applications folder yet. If the App Store is still downloading it, wait for it to finish and run this again."
export DEVELOPER_DIR="$xcode/Contents/Developer"
version="$(xcrun swiftc --version 2>&1)" || { echo "$version"; stop "Xcode isn't ready. Open Xcode once, press Agree, wait until it has finished installing its parts, then run this again."; }
sdk="$(xcrun --sdk macosx --show-sdk-path 2>/dev/null)"
[ -d "$sdk" ] || stop "Xcode's macOS parts are missing. Open Xcode once, let it finish installing, then run this again."
echo "Xcode is ready."

# --- your signing certificate: find a working one, or say exactly what is wrong with the one there is ---
working() { security find-identity -v -p codesigning 2>/dev/null | grep '"Apple Development' | head -1 | awk '{print $2}'; }
renew="In Xcode, open Settings, then the accounts tab. Select your account, press Manage Certificates, press +, and choose Apple Development. Then run this again."
certificate="$(working)"

if [ -z "$certificate" ]; then
  identity="$(security find-identity -p codesigning 2>/dev/null | grep '"Apple Development' | head -1)"
  mine="$(mktemp /tmp/wound-down-cert.XXXXXX)"
  security find-certificate -a -c "Apple Development" -Z -p 2>/dev/null > "$mine.all"
  hash="$(echo "$identity" | awk '{print $2}')"
  # the text of the certificate that goes with the key, or of the last one when no key goes with any
  awk -v want="$hash" '/SHA-1 hash:/ {take = (want == "" || $NF == want); if (take) text = ""} /BEGIN CERTIFICATE/ {on = 1} {if (on && take) text = text $0 "\n"} /END CERTIFICATE/ {on = 0} END {printf "%s", text}' "$mine.all" > "$mine"

  if [ ! -s "$mine" ]; then
    stop "There is no Apple Development certificate in this Mac's keychain. $renew If Xcode already lists one there, it belongs to another Mac or its key is gone, so make a new one."
  fi
  if [ -z "$identity" ]; then
    stop "Your Apple Development certificate is here, but its private key is missing, so it can't sign anything. Quit Xcode. Open Keychain Access, find the certificate that starts with \"Apple Development\", and delete it. Open Xcode again. $renew"
  fi
  echo "There is a certificate, but your Mac doesn't accept it yet. It says: $(echo "$identity" | grep -oE 'CSSMERR[A-Z_]*' || echo 'no reason given')"
  case "$identity" in
    *EXPIRED*) stop "Your Apple certificate has run out. Check that this Mac's date is right. If it is, delete the certificate that starts with \"Apple Development\" in Keychain Access. $renew" ;;
    *REVOKED*) stop "Apple has cancelled this certificate, which happens when a newer one replaces it. Delete the one that starts with \"Apple Development\" in Keychain Access. $renew" ;;
  esac

  # it needs Apple's own certificate above it. Which one is written in it, as G1 to G6.
  above="$(openssl x509 -in "$mine" -noout -issuer_hash 2>/dev/null)"
  letter="$(openssl x509 -in "$mine" -noout -issuer 2>/dev/null | grep -oE 'OU ?= ?G[0-9]' | grep -oE 'G[0-9]')"
  have=""
  security find-certificate -a -c "Apple Worldwide Developer Relations" -p 2>/dev/null > "$mine.apple"
  while IFS= read -r line; do
    case "$line" in *BEGIN*) : > "$mine.one" ;; esac
    echo "$line" >> "$mine.one"
    case "$line" in *END*)
      if [ "$(openssl x509 -in "$mine.one" -noout -subject_hash 2>/dev/null)" = "$above" ] && openssl x509 -in "$mine.one" -noout -checkend 0 >/dev/null 2>&1; then have=yes; fi ;;
    esac
  done < "$mine.apple"
  echo "It was issued by Apple Worldwide Developer Relations ${letter:-(unknown)}. $([ -n "$have" ] && echo "That one is in your keychain." || echo "That one is missing from your keychain.")"

  if [ -z "$have" ]; then
    case "$letter" in G2|G3|G4|G5|G6) ;; *) stop "Your certificate needs one from Apple that this script doesn't recognize. \"Build log.txt\" has the details." ;; esac
    link="https://www.apple.com/certificateauthority/AppleWWDRCA$letter.cer"
    echo
    echo "Your Mac is missing Apple's own certificate, the one that vouches for yours. It's public and comes from Apple:"
    echo "  $link"
    printf "Should I download it from Apple and add it to your keychain? Type y and press Return: "
    read -r answer < "${ANSWERS:-/dev/tty}"
    echo
    case "$answer" in [yY]*) ;; *) stop "Nothing was added. To do it yourself, open that link, double-click the file it downloads, add it to the login keychain, and run this again." ;; esac
    curl -fsSL --max-time 60 -o "$mine.cer" "$link" || stop "The download from Apple didn't work. Open $link yourself, double-click the file, add it to the login keychain, and run this again."
    [ "$(openssl x509 -inform der -in "$mine.cer" -noout -subject_hash 2>/dev/null)" = "$above" ] || stop "What came back isn't the certificate yours needs, so it wasn't added."
    security add-certificates "$mine.cer" || echo "(Your Mac says it couldn't add it, or already has it.)"
    certificate="$(working)"
    [ -n "$certificate" ] || stop "Apple's certificate is in place, but your Mac still doesn't accept yours. Restart the Mac and run this again."
  else
    echo "Changed trust settings on this Mac, if any:"
    security dump-trust-settings 2>&1 | grep -E 'Cert [0-9]|No Trust' | sed 's/Apple Development:.*/Apple Development/' | head -8
    stop "Everything it needs is there, so its trust was probably changed by hand. In Keychain Access, double-click the certificate that starts with \"Apple Development\", open Trust, and set When using this certificate to Use System Defaults. Do the same for the ones named Apple Worldwide Developer Relations. Then run this again."
  fi
fi
echo "Your Apple certificate is ready."

work="$(mktemp -d /tmp/wound-down.XXXXXX)" || stop "Couldn't make a temporary folder."
app="$work/$name.app"
appex="$app/Contents/PlugIns/WoundDownWidget.appex"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" "$appex/Contents/MacOS" "$appex/Contents/Resources"
target="$(uname -m)-apple-macos15.0"

step "Building the app"
xcrun swiftc -O -swift-version 5 -target "$target" -sdk "$sdk" -module-name WoundDown \
  "$source/main.swift" "$source/Day.swift" -o "$app/Contents/MacOS/WoundDown" \
  -framework AppKit -framework WebKit -framework WidgetKit || stop "The app didn't build."

step "Building the widget"
xcrun swiftc -O -swift-version 5 -target "$target" -sdk "$sdk" -module-name MachineWidget -parse-as-library -application-extension \
  "$source/Widget.swift" "$source/Day.swift" -o "$appex/Contents/MacOS/WoundDownWidget" \
  -framework AppKit -framework SwiftUI -framework WidgetKit -Xlinker -e -Xlinker _NSExtensionMain || stop "The widget didn't build."

step "Packing the pictures"
cp "$source/App-Info.plist" "$app/Contents/Info.plist" && cp "$source/Widget-Info.plist" "$appex/Contents/Info.plist" || stop "Couldn't copy the app's details."
cp -R "$source/page" "$app/Contents/Resources/page" && cp -R "$source/pictures" "$appex/Contents/Resources/pictures" || stop "Couldn't copy the pictures."
build="$(date +%Y%m%d%H%M)"
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion $build" "$app/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion $build" "$appex/Contents/Info.plist"
mkdir "$work/icon.iconset"
for size in 16 32 128 256 512; do
  sips -z $size $size "$source/icon.png" --out "$work/icon.iconset/icon_${size}x${size}.png" >/dev/null 2>&1
  sips -z $((size * 2)) $((size * 2)) "$source/icon.png" --out "$work/icon.iconset/icon_${size}x${size}@2x.png" >/dev/null 2>&1
done
iconutil -c icns "$work/icon.iconset" -o "$app/Contents/Resources/icon.icns" || echo "(The icon didn't work. Everything else goes on.)"

step "Signing it. If your Mac asks for your login password for the keychain, type it and press Always Allow."
xattr -cr "$app"
codesign --force --timestamp=none --sign "$certificate" --entitlements "$source/Widget.entitlements" "$appex" &&
  codesign --force --timestamp=none --sign "$certificate" "$app" &&
  codesign --verify --deep --strict "$app" || stop "Signing didn't work. Run this again, and press Always Allow when your Mac asks."

step "Putting it in Applications"
folder="/Applications"
[ -w "$folder" ] || { folder="$HOME/Applications"; mkdir -p "$folder"; }
home="$folder/$name.app"
# the new copy waits beside the old one, so the change itself takes an instant and the machine keeps its place
fresh="$(mktemp -d "$folder/.wound-down-new.XXXXXX")" || stop "Couldn't write to $folder."
clear_fresh() { case "$fresh" in "$folder"/.wound-down-new.??????) rm -rf "$fresh" ;; esac; }
ditto "$app" "$fresh/app" || { clear_fresh; stop "Couldn't copy it to $folder."; }
pkill -x WoundDown 2>/dev/null; sleep 1
if [ -e "$home" ]; then
  was="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$home/Contents/Info.plist" 2>/dev/null)"
  [ "$was" = "$app_id" ] || { clear_fresh; stop "There is already something else called \"$name\" in $folder. Move it away and run this again."; }
  mv "$home" "$fresh/previous" || { clear_fresh; stop "Couldn't replace the earlier version. Close Wound Down and run this again. If your Mac says Terminal was kept from changing apps, allow Terminal under App Management in System Settings, Privacy & Security, first."; }
fi
mv "$fresh/app" "$home" || { [ -e "$fresh/previous" ] && mv "$fresh/previous" "$home"; clear_fresh; stop "Couldn't put the new version in place. The earlier one is back where it was."; }
pkill -x WoundDownWidget 2>/dev/null
clear_fresh
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$home"
pluginkit -a "$home/Contents/PlugIns/WoundDownWidget.appex"
pluginkit -e use -i "$widget_id"
open "$home" || stop "It was built, but it didn't open."

case "$work" in /tmp/wound-down.??????) rm -rf "$work";; esac      # its own temporary folder, so your Mac never sees a second copy

found=""
for wait in 1 2 3 4 5 6 7 8 9 10; do
  found="$(pluginkit -m -i "$widget_id" 2>/dev/null)"
  [ -n "$found" ] && break
  sleep 1
done
echo
if [ -n "$found" ]; then
  echo "DONE. Your Mac knows the widget."
  echo "If the machine was on your desktop already, it should still be there. If it's gone or stays gray, remove it and add it again."
  echo "To add one: right-click an empty spot on the desktop, choose Edit Widgets, search for Wound Down, and drag one out, small or large."
else
  echo "The app is built and open, but your Mac hasn't listed the widget yet."
  echo "Close Wound Down, open it once more from Applications, then look in Edit Widgets. If it isn't there, \"Build log.txt\" has the details."
fi
echo
echo "--- details, if something is off ---"
codesign -dv "$home/Contents/PlugIns/WoundDownWidget.appex" 2>&1 | grep -E 'Identifier|Signature|flags'
echo "listed: ${found:-no}"
log show --last 2m --style compact --predicate '(process == "chronod" OR process == "pkd") AND eventMessage CONTAINS "wounddown"' 2>/dev/null | tail -15
sleep 0.3
