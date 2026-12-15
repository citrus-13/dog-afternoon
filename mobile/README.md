# 尾巴镇手机内测工程

游戏离线资源来自同一提交的 town-cache.js，打包前逐项检查 SHA-256。原生包包含本机存档、导入导出、日记文件系统分享和触感接口；本机照片只提取毛色。Firebase Web SDK 随包离线提供，有网时可使用已配置项目的邮箱注册、登录和云存档。离线时仍可进入游戏并使用本机进度，不会把未上传的修改说成云备份。真实喂食器仍未连接。

Google 和 Apple 通过原生插件取得凭据，再交给 Web Firebase Auth 管理游戏账号，原生包不使用 WebView 弹窗登录。两平台的社交登录默认关闭，只有本地构建时提供并匹配实际 Firebase 平台配置后才开放对应按钮。网页 Apple 登录的配置不会自动打开原生 Apple 登录。

## iPhone 试玩

在 iPhone 的 Safari 打开[安装页](https://citrus-13.github.io/dog-afternoon/town.html?install=1)，轻点共享，选择「添加到主屏幕」，若有「作为网页 App 打开」就保持开启，点添加。首次从图标启动时联网，在「日记」的「安装与离线」里确认离线就绪。已有进度先绑定云存档或导出副本。

## 在 macOS 上准备本地工程

在空的本机构建目录中复制 mobile 文件夹后，使用 Node 22 及以上版本。需要完整 Xcode 才能编译 iOS，需要 Java 21 与 Android SDK 36 才能编译安卓。

```sh
cd mobile
npm ci --ignore-scripts --no-audit --no-fund
bash scripts/prepare.sh /absolute/path/to/dog-afternoon
npm run open:ios
npm run open:android
```

生成脚本创建新工程并检查资源、图标、版本与插件。已有 ios 或 android 目录时会停止，以保留本机修改。更新网页时先在源码根目录执行 `node build-town-cache.mjs`。再用空目录重新生成，按需合并原生修改。

## 原生账号配置

默认构建只包含 Haptics、Share、Filesystem 插件。Firebase 原生认证插件锁定为 `@capacitor-firebase/authentication@8.7.0`，仅在某平台配置通过检查时包含该平台插件，避免 Android 在没有 Firebase 原生配置时初始化失败。邮箱登录和 Firestore Lite 存档直接使用随包的 `vendor/town-firebase.js`，无需原生 Firebase 文件。

在仓库外复制 `native-auth.example.json`，为实际要启用的平台填写 `providers`（`["google"]`、`["apple"]` 或两者）及 `firebaseConfig` 的绝对路径。iOS 对应真实 `GoogleService-Info.plist`，Android 对应真实 `google-services.json`。未准备好的平台保留空数组。构建脚本核对项目 ID、应用 ID、客户端字段，拒绝项目错配、服务账号密钥和缺失的 Google OAuth 客户端。不要填写示例身份，也不要把私钥、服务账号或签名放入配置文件。

```sh
TAIL_TOWN_NATIVE_AUTH_CONFIG=/absolute/local/path/native-auth.json \
  bash scripts/prepare.sh /absolute/path/to/dog-afternoon
```

脚本自动把公开原生客户端配置加入生成工程、设置 iOS Google 回调 URL scheme、Apple entitlement、Google 的 Swift Package trait 与 Android 依赖。iOS 社交登录构建需要支持 Swift 6.1 的 Xcode。每次更新网页包也要使用相同环境变量，否则新包会保守地关闭社交登录入口。`evidence/native-auth.json` 记录配置匹配结果，不包含令牌或密钥。

在生成配置之前，发行方仍需在 Firebase 注册与当前 `appId` 一致的 iOS / Android 应用并开启对应 provider；Android 还需登记实际签名 SHA 指纹。iOS Google 的 reversed client ID 来自下载的 plist。Apple 需要已具备的 Apple Developer 身份、正确的 App ID / Sign in with Apple capability、Firebase 中的 Apple provider；Android Apple 还使用 Apple Service ID 和 Firebase HTTPS 回调。Apple 私钥仅在相应控制台配置，不进入本地包。这里的脚本不会创建云项目、开通付费服务或提交控制台配置。参见 [Firebase Apple Android 配置](https://firebase.google.com/docs/auth/android/apple)、[插件 Google 配置](https://github.com/capawesome-team/capacitor-firebase/blob/main/packages/authentication/docs/setup-google.md) 与 [Web SDK 凭据桥接](https://github.com/capawesome-team/capacitor-firebase/blob/main/packages/authentication/docs/firebase-js-sdk.md)。

原生网页 CSP 仅放行 `identitytoolkit.googleapis.com`、`securetoken.googleapis.com` 和 `firestore.googleapis.com` 的 HTTPS 请求；脚本、样式、游戏素材仍本地加载，外部 iframe 和导航保持关闭。启用额外 App Check / reCAPTCHA 强制策略需另行验证，不在当前允许列表中。

Android Apple 的插件流程会临时创建原生 Firebase 会话；桥接在成功或失败后清理该会话，要求 ID token 与原始 nonce 同时存在，再把凭据交给 Web SDK。系统回收页面而丢失 nonce 时会拒绝该结果，需要重新登录。配置检查和模拟桥接测试不能证明真实账号登录成功；需要在已正确签名的真实 iPhone / Android 上完成登录、重启恢复、注销、账号切换和云读写验收。

## 日记文件分享

`shareNativeFile({filename,text})` 把 HTML / JSON 写入应用 `Cache` 目录后调用系统分享面板，无需相册或外部储存权限。为 Android 接收应用保留刚分享的文件，下一次分享时只清理此功能创建且超过一天的缓存目录。iOS 工程加入 Filesystem 所需的文件时间戳使用声明。参见 [Capacitor Filesystem](https://capacitorjs.com/docs/apis/filesystem) 与 [Share](https://capacitorjs.com/docs/apis/share)。

## 内测构建

手动运行 Mobile beta 工作流可生成 Android Release APK、AAB 和 iPhone 模拟器截图。工作流使用只读仓库权限。Android-unsigned 中的两个文件须由发行方在本机签名。Android-beta 中的 smoke 包只用于模拟器验证，使用一次性签名，不能用于分发或覆盖安装。卸载前请导出存档并保存在私人位置，安装后再导入。iOS 模拟器运行结果仅用于开发验收。另一个独立任务用 iphoneos SDK 构建 arm64 版本并检查包内资源。CI 产物为未签名 IPA，无法直接安装。用 Xcode 登录账号并选定开发团队后可给自己的设备签名。

Google 版从 main 手动选择 `google_login`。此开关只读取仓库 Actions 的 `TOWN_IOS_CLIENT_B64` 和 `TOWN_ANDROID_CLIENT_B64`，分别为上述两份 Firebase 公开客户端文件的 Base64 编码。新版配置须匹配应用标识、Firebase 项目和签名指纹。请勿在这里放入服务账号、签名文件、OAuth 密钥或口令。Google 选项默认关闭，缺少配置时显式启用会停止构建。签名包覆盖升级测试会在离线模拟器里核对邮箱和 Google 按钮，不会选择账号。真机应另外检查系统授权、回调、重启和云端恢复。

应用标识暂定为 `io.github.citrus13.tailtown`，上架前需确定发行主体、应用标识、发布签名和隐私申报，再做真机验证。

## 跨平台存档演练

手动运行 Native account handoff 工作流。按 source 选择 Android 或 iPhone，发起端用游戏表单注册隔离邮箱，验证后绑定游客的狗和日记。强停重启后，工作流仅转移 demo-tail-town 模拟器的 Auth 和 Firestore 数据。另一平台的空白模拟器从登录、预览到确认恢复，再冷启动并打开回忆册。接收端用错误密码确认删除会被拒绝，然后用正确的测试密码注销，检查本机与模拟后台已清理，旧登录失效，空标记仍在。两个系统各有独立的本机存储，测试还会单独读回模拟数据库。该工作流使用合成档案。它不会访问生产账号、执行真实邮件发送、使用发行签名或验证真机。

测试工具只在临时生成的模拟器应用中替换启动入口、限制网络到回环端口并移除生产配置。安卓调试包通过 adb reverse 访问本机模拟器。发布包保留严格的 HTTPS 限制，不含测试入口和探针。原生工程如需再次执行 cap sync，随后请用同一配置运行 node scripts/configure-auth.mjs finalize --source /absolute/path/to/dog-afternoon 和 node scripts/check.mjs，检查两个系统的登录方式没有串用。
