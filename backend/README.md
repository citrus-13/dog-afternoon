# 尾巴镇手机内测

[手机安装入口](https://citrus-13.github.io/dog-afternoon/town.html?install=1) · [直接玩](https://citrus-13.github.io/dog-afternoon/town.html)

在手机系统浏览器里打开。iPhone 用 Safari 的「共享」和「添加到主屏幕」，有「作为网页 App 打开」时保持开启。Android 在 Chrome 中点「安装尾巴镇」，或使用浏览器菜单安装。首次从图标启动时保持联网，到「账号与存档 → 安装与离线」确认离线就绪。

## 账号与存档

- 游客可以直接玩。左上角小人按钮提供邮箱注册、验证、登录、密码重置和 Google 登录。登录后选择云存档，第一次绑定可复制原来的游客进度。用不同浏览器或主屏幕应用时，本地数据可能彼此独立。换设备前先确认云端同步或导出 JSON。
- 设备按玩家分开保存。绑定后，有修改时合并写入，切到后台时也会尝试上传。网络中断时保留本机进度。换机或登录后选云存档，预览宠物、纪念卡和饼干数再确认恢复。遇到同账号多设备冲突时需要选择版本。
- 提供最近 5 份历史版本和恢复前的一份本机副本。它们用于撤销，无法抵御整个云项目的数据丢失。长期保留可另存文件，导出内容为明文，请妥善保管。未启用付费托管备份。
- Firebase Authentication 处理登录，Cloud Firestore 存放经筛选的游戏进度，包括狗狗昵称、像素外观、生日、成长、相册和小镇布置。账号凭据、照片、饭碗流水、设备设置不放入游戏存档。登出后本机仍保留该账号的进度。游戏不接收喂食器凭据。普通玩家或访客的操作不会触发实体喂食。
- 异步串门通过邀请和回访链接完成，也可在「朋友 → 邀请朋友」粘贴链接。接收方能看到链接里的宠物昵称、外观和邀请方小院布置，请只分享给合适的人。

## 后台与复现

Firebase 项目使用标准版 Firestore 和默认数据库。每个通过邮箱验证的账号只读写自己的 players 文档。禁止集合扫描。更新必须使用递增版本、服务端时间并保留上一个版本。生产访问规则见 [firestore.rules](firestore.rules)。[索引配置](firestore.indexes.json)提供可选的大字段索引排除。未保存管理密钥。网页采用 [Firebase 公开 Web 配置](https://firebase.google.com/docs/projects/api-keys)，访问权限由后端规则校验。

本地测试时，将本目录的规则、模拟器配置和测试脚本复制到独立工作区。准备 Node、Java 和 Firebase CLI，使用下列命令。模拟器监听本机 19099、18088，模拟邮箱不会发出真实邮件。

```sh
npm install --no-save firebase@12.19.0 @firebase/rules-unit-testing@5.0.2 firebase-tools@15.39.0 esbuild@0.28.2
npx firebase emulators:exec --only auth,firestore --project demo-tail-town 'node check-rules.mjs'
```

需要调试账号界面时，运行上面的 emulators:start，保持同一个 demo 项目。另开本机静态站点访问 /town.html?emulator=1。仅在 localhost 和 127.0.0.1 且带该参数时连接模拟器。线上永远使用真实项目。

用 esbuild 将 firebase-client.mjs 构建为项目 vendor/town-firebase.js，参数为 `--bundle --platform=browser --target=es2020 --format=esm --minify --legal-comments=eof`。更新前端后，在仓库根目录执行 `node build-town-cache.mjs` 再运行 `node --test tests/*.test.mjs`。服务工作线程会核对资源哈希，全部成功才启用新版本。
