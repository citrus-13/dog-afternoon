# 尾巴镇手机内测工程

游戏离线资源来自同一提交的 town-cache.js，打包前逐项检查 SHA-256。工程只开启本机存档、导入导出、系统分享和触感接口。使用本机照片时只提取毛色。原生内测版不登录云账号，也不连接真实喂食器。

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

## 内测构建

手动运行 Mobile beta 工作流可生成 Android 调试 APK 和 iPhone 模拟器截图。工作流使用只读仓库权限。临时调试签名与每次构建绑定，无法保证覆盖安装。卸载前请导出存档并保存在私人位置，安装后再导入。iOS 模拟器运行结果仅用于开发验收。

应用标识暂定为 `io.github.citrus13.tailtown`，上架前需确定发行主体、应用标识、发布签名和隐私申报，再做真机验证。
