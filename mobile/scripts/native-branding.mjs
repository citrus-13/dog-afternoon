import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const text = path => readFileSync(join(root, path), 'utf8');
const write = (path, data) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), data); };
const icon = join(root, 'www/assets/town-512.png');
if (!existsSync(icon)) throw Error('Run the web bundle step first.');
const resize = (size, target) => {
  const result = process.platform === 'darwin'
    ? spawnSync('/usr/bin/sips', ['--resampleHeightWidth', String(size), String(size), icon, '--out', join(root, target)], { encoding: 'utf8' })
    : spawnSync('convert', [icon, '-resize', size+'x'+size+'!', '-strip', 'PNG32:'+join(root,target)], { encoding: 'utf8' });
  if (result.status !== 0) throw Error('Icon generation failed: '+(result.stderr || result.error));
};
const pbx = 'ios/App/App.xcodeproj/project.pbxproj';
write(pbx, text(pbx).replace(/MARKETING_VERSION = [^;]+;/g, 'MARKETING_VERSION = 1.10.0;').replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, 'CURRENT_PROJECT_VERSION = 16;'));
const gradle = 'android/app/build.gradle';
write(gradle, text(gradle).replace(/versionName "[^"]+"/, 'versionName "1.10.0"').replace(/versionCode \d+/, 'versionCode 16'));
// Match the exact npm runtime version; sync may regenerate this file, so pin after each sync.
const spm = 'ios/App/CapApp-SPM/Package.swift';
write(spm, text(spm).replace(/\.package\(url: "https:\/\/github.com\/ionic-team\/capacitor-swift-pm.git", (?:from|exact): "[^"]+"\)/, '.package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", exact: "8.7.1")'));
resize(1024, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
const splash = 'ios/App/App/Assets.xcassets/Splash.imageset';
for (const name of readdirSync(join(root, splash)).filter(name => name.endsWith('.png'))) copyFileSync(icon, join(root, splash, name));
write('ios/App/App/Base.lproj/LaunchScreen.storyboard', `<?xml version="1.0" encoding="UTF-8"?>
<document type="com.apple.InterfaceBuilder3.CocoaTouch.Storyboard.XIB" version="3.0" toolsVersion="17132" targetRuntime="iOS.CocoaTouch" propertyAccessControl="none" useAutolayout="YES" launchScreen="YES" useTraitCollections="YES" useSafeAreas="YES" colorMatched="YES" initialViewController="01J-lp-oVM">
  <device id="retina4_7" orientation="portrait" appearance="light"/>
  <dependencies><deployment identifier="iOS"/><plugIn identifier="com.apple.InterfaceBuilder.IBCocoaTouchPlugin" version="17105"/><capability name="documents saved in the Xcode 8 format" minToolsVersion="8.0"/></dependencies>
  <scenes><scene sceneID="EHf-IW-A2E"><objects>
    <viewController id="01J-lp-oVM" sceneMemberID="viewController">
      <view key="view" contentMode="scaleToFill" id="root-view"><rect key="frame" x="0.0" y="0.0" width="375" height="667"/><autoresizingMask key="autoresizingMask" widthSizable="YES" heightSizable="YES"/>
        <subviews><imageView userInteractionEnabled="NO" contentMode="scaleAspectFit" image="Splash" translatesAutoresizingMaskIntoConstraints="NO" id="town-icon"><rect key="frame" x="139.5" y="285.5" width="96" height="96"/><constraints><constraint firstAttribute="width" constant="96" id="icon-width"/><constraint firstAttribute="height" constant="96" id="icon-height"/></constraints></imageView></subviews>
        <color key="backgroundColor" red="0.2039215686" green="0.2862745098" blue="0.2235294118" alpha="1" colorSpace="custom" customColorSpace="sRGB"/>
        <constraints><constraint firstItem="town-icon" firstAttribute="centerX" secondItem="root-view" secondAttribute="centerX" id="icon-x"/><constraint firstItem="town-icon" firstAttribute="centerY" secondItem="root-view" secondAttribute="centerY" id="icon-y"/></constraints>
      </view>
    </viewController><placeholder placeholderIdentifier="IBFirstResponder" id="iYj-Kq-Ea1" userLabel="First Responder" sceneMemberID="firstResponder"/>
  </objects></scene></scenes><resources><image name="Splash" width="512" height="512"/></resources>
</document>
`);
const res = 'android/app/src/main/res';
for (const [density, size] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) {
  for (const name of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground']) resize(size, `${res}/mipmap-${density}/${name}.png`);
}
write(`${res}/drawable/tail_town_foreground.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<inset xmlns:android="http://schemas.android.com/apk/res/android" android:drawable="@mipmap/ic_launcher_foreground" android:inset="18%"/>\n');
for (const name of ['ic_launcher', 'ic_launcher_round']) write(`${res}/mipmap-anydpi-v26/${name}.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/ic_launcher_background"/><foreground android:drawable="@drawable/tail_town_foreground"/></adaptive-icon>\n');
write(`${res}/values/ic_launcher_background.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_background">#344939</color></resources>\n');
write(`${res}/values/styles.xml`, `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <style name="AppTheme" parent="Theme.AppCompat.Light.DarkActionBar"><item name="colorPrimary">#344939</item><item name="colorPrimaryDark">#344939</item><item name="colorAccent">#DAD6B6</item></style>
  <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar"><item name="windowActionBar">false</item><item name="windowNoTitle">true</item><item name="android:background">@null</item></style>
  <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen"><item name="windowSplashScreenBackground">#344939</item><item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher</item><item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item></style>
</resources>
`);
console.log('Pinned native version 1.10.0, runtime 8.7.1, and generated platform icon sizes from the existing 512px town icon.');
