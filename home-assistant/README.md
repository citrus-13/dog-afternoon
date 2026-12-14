# 尾巴镇家庭面板与通用喂食器接口

在家庭面板内打开尾巴镇，点客厅的「饭碗」再选「家里的喂食器」。虚拟喂食、生日会和游戏奖励都不会触发实体出粮。普通网页和做客链接没有实体控制权限。更换狗狗照片只改变游戏角色，实体设备绑定始终由面板管理员配置，确认时请核对面板显示的宠物及克数。

对接新品牌时，先在 Home Assistant 提供以下四项。面板可以先只读运行。

| 接口 | 设备适配器需要提供的内容 |
| --- | --- |
| `feeder_button` | 执行一次已校准的固定份量，禁止自动重试 |
| `online` | 设备和中间网关实际可用时为开 |
| `last_dispensed` | 最新的一次设备出粮报告时间，含时区 |
| `daily_grams` | 设备当日累计出粮克数，含手动与定时出粮。按份估算需标注来源 |

没有设备时可以先运行仓库里的测试。`node --test tests/town-life.test.mjs` 验证页面消息和回报流程，`python3 -m unittest discover -s tests -p 'test_*.py'` 验证本地出粮账本。两者都不连接真实设备。

普通游戏仍可以独立使用。默认卡片只读实体喂食记录；只有管理员明确配置狗狗与喂食器对应关系、安装本目录后端并通过设备验收后，游戏才能提出实体出粮请求。游戏不能指定克数、服务、设备地址或凭据。实体指令必须在 **Home Assistant 家庭面板** 内再次确认。

这里提供的是未在真实设备上验收的安装包，仓库本身没有连接、部署或操控任何喂食器。设备报告出粮不代表宠物吃下了食物；多只宠物共用碗时也不能据此判断谁吃了。

## 只读卡片（兼容原有配置）

把 [dog-afternoon-card.js](./dog-afternoon-card.js) 放入 HA 配置目录的 `www/`，添加 JavaScript 模块资源 `/local/dog-afternoon-card.js?v=3`。[HA 资源注册说明](https://developers.home-assistant.io/docs/frontend/custom-ui/registering-resources/)

```yaml
type: custom:dog-afternoon-card
last_dispensed: sensor.feeder_last_feeding
daily_amount: sensor.feeder_food_dispensed_today # 可选，保留设备原单位
```

`last_dispensed` 必须是设备报告的实际出粮时间（带时区）。不能用计划时间、HA 实体更新时间或按钮点击时间代替。可以额外安装[家庭共享饮食资料面板](./household-diet.md)：主人设置的资料、家庭共享传感器记录和游戏内手动记录有不同来源，不会自动混成实际摄入量。

## 可选实体控制：先配置服务器，再绑定卡片

复制 `custom_components/dog_afternoon/` 整个目录到 HA 配置目录的 `custom_components/dog_afternoon/`。在 `configuration.yaml` 添加以下配置并重启 HA。此处克数仅为**格式示例**，必须根据实际宠物、食品和已验证的喂食器份量重新设定；不能把示例当喂养建议。

```yaml
dog_afternoon:
  dogs:
    - dog_id: sheepdog
      feeder_button: button.sheepdog_feeder_give_snack
      last_dispensed: sensor.sheepdog_feeder_last_feeding
      daily_grams: sensor.sheepdog_feeder_verified_grams_today
      online: binary_sensor.sheepdog_feeder_online
      portion_grams: 20
      daily_limit_grams: 100
      cooldown_seconds: 3600          # 最少 300 秒，所有家庭成员共享
      max_report_age_seconds: 120     # 不超过 24 小时，仅限当天，按实测报告周期配置
      report_timeout_seconds: 120     # 最多 300 秒；超时锁定，不自动重试
```

使用 Aqara C1（ZNCWWSQ01LM）的家庭可查看 [C1 接入说明](./aqara-c1.md)，配合 [MQTT 按钮和传感器配置](./mqtt-reference.md)。请先在自家设备上核准每份克数和设备回报，再开放出粮。

这会产生 `sensor.dog_afternoon_sheepdog`。在只读卡片上加上：

```yaml
dog_id: sheepdog
meal_status: sensor.dog_afternoon_sheepdog
```

`dog_id` 必须精确对应游戏中的狗；自家照片创建的 `pet-<UUID>` 也支持。实体名将 ID 中的 `-` 替换成 `_`，如 `pet-abcd` 对应 `sensor.dog_afternoon_pet_abcd`。同一个喂食按钮只能绑定一只狗，转换后实体名冲突会拒绝启动。该绑定只规定请求要操作哪台设备，不是摄入识别。

### 固定设备命令及报告要求

唯一的执行适配器是 HA `button.press`，目标是 YAML 固定的 `feeder_button`，没有来自游戏的动作参数。例如 **Whisker Feeder-Robot 的 Give snack 按钮**，官方文档说明它发放一个 snack portion，并提供 Last feeding、Food dispensed today 实体。[Whisker 官方集成文档](https://www.home-assistant.io/integrations/litterrobot/#feeder-robot)

管理员必须先验证这一按钮在自家设备上的真实单次份量。`portion_grams` 是每次动作的固定保守克数预算，不能让设备插片、份量或供应商 App 设置在背后改变它。若实际报告少于这个预算，系统宁可保持锁定，交由管理员核对。原生 Whisker 日总量以杯为单位，**不是克**；不要把杯数直接填入克数传感器。食品密度、出粮误差或未证实的换算无法支持准确的真实克数声称。

`daily_grams` 必须由管理员控制的设备报告适配层提供以下状态和属性：

```yaml
state: "40"
attributes:
  unit_of_measurement: g
  local_date: "2026-11-30"         # 设备日报对应的 HA 本地日期
  reported_at: "2026-11-30T12:30:00+01:00" # 实际收到当前设备测量的时间
```

它需要覆盖同一喂食器所有来源的出粮。`reported_at` 必须随真实硬件报告更新，不能用模板 `now()`、HA 的 `last_updated` 或常开助手伪造新鲜度。`online` 必须反映实际设备可达性。`last_dispensed` 必须是设备实际出粮记录，不能用命令成功返回代替。未具备这些能力的设备保持只读模式；本包没有假装原生 Whisker 传感器已经满足这份克数和新鲜度契约。首次启用也需要已有可核验的出粮时间基线。

确认界面显示服务器配置的本次份量、设备今日已报告量、剩余可请求额度。后者会扣除尚未报告的已预留份量，所以可能小于“每日额度减已报告量”。确认最多等待 60 秒；连接丢失、额度变化、切换狗狗或主动取消均撤销尚未发送的确认。成功返回服务调用仅显示已发送；只有实际出粮时间与日报数量同时推进才显示设备已报告。

### 家庭共享限额与不重复执行

所有卡片、浏览器和家庭成员调用同一 HA 后端。同一进程的全局锁与 `.storage/dog_afternoon.sqlite3` 持久账本负责：

- 在任何设备命令之前同步持久化请求 ID 和份量预留；重复 ID、并发请求、待处理出粮、间隔限制与超出服务器克数预算都不能再次触发设备。
- 当天额度计算保留未报告预留量，并纳入设备额外报告的出粮。日总量倒退、日期不符、离线或报告过期均拒绝发送。
- 设备调用失败、超时，或带未完成预留的 HA 重启，都按结果未知锁定。迟到报告不会自动解除未知状态，也不会重发。
- 日期跨天不会解除未完成请求。重启不会清除请求去重历史或当日预留。

这个保证适用于通过本服务发出的请求。硬件按钮、厂商 App、设备自动计划、重力补粮和其他 HA 自动化可以绕过服务；原有设备计划与物理按钮可以保留；本服务的额度只约束从本应用发出的请求，不能当作覆盖所有来源的硬件总闸。本包无法拦截硬件自身的独立喂食，也无法弥补设备对重量报告的不准确。HA 管理员依旧拥有设备控制权。日总量有延迟时，尚未报告的外部出粮可能使实际总量超过本应用预算；同时发生的计划、手动与应用出粮不能仅凭总量变化归因到某一次指令。不要并行运行两套 HA 实例控制同一台喂食器。

### 管理员核对未知结果与调整限额

不要删除或手动编辑账本解锁。管理员先检查实体设备、碗和设备历史，确保原指令已经结束且不会稍后执行；在 HA 的开发者工具动作页调用 **非出粮** 服务：

```yaml
action: dog_afternoon.reconcile
data:
  dog_id: sheepdog
  request_id: "从状态实体 request_id 属性复制完整值"
  note: "已人工核对设备历史和碗，确认原指令不再待执行。"
```

该服务要求已登录的 HA 管理员、匹配的未完成请求及新鲜设备报告；记录核对说明，解除锁定，保留当日原预留克数和请求 ID，即使核对认为没有出粮也不退额度。它不发送硬件命令。跨日核对完成后才允许按新一天设备日报建立额度。

修改 YAML 中份量、日额度、间隔或报告时限并重启后，服务先保持禁止发送。核对所有未完成请求后，由管理员调用 `dog_afternoon.accept_configuration`（无参数）接受当前服务器配置；原日账与请求历史保留，降低额度不会抹除已用额度。改狗 ID、设备或传感器属于身份迁移，服务不自动接受；先恢复原配置，再制定有记录的迁移方案。不要通过新 ID 绕开累计额度。

### 私密边界与协议

HA 登录信息和设备凭据留在 HA。公共网页仅接收当前绑定 dog ID、请求 ID 和状态，不接收家庭克数、饮食资料、传感器实体 ID 或令牌。父卡片检查消息的固定游戏 origin 与实际 iframe `contentWindow`；服务器再次检查已登录用户具有目标喂食按钮控制权限。游戏不能自动点击父页面确认。

- 游戏发送 `{type:'dog-afternoon:home-hello'}`；卡片回应 `{type:'dog-afternoon:home-ready', dogId}`，无绑定时 `dogId:null`。
- 卡片发送 `{type:'dog-afternoon:availability', dogId, available}`。当前设备不可用、额度不足或已有待确认的请求时，像素客厅会禁用申请按钮。父卡片仍在确认前重新检查设备状态。
- 游戏发送 `{type:'dog-afternoon:request-meal', dogId, requestId}`；ID 为每次有意请求生成的稳定 16–80 字符字母数字、下划线或连字符串。
- 卡片返回 `{type:'dog-afternoon:home-status', dogId, requestId, status}`，其中 `status` 为 `confirm / sent / reported / cancelled / blocked / unknown`。
- 游戏发送匹配的 `dog-afternoon:withdraw-meal` 可撤销尚未提交的确认；已提交的硬件指令无法从游戏撤回。

不要把 HA 令牌放入游戏 URL、源代码或 GitHub。家庭共享资料、可选实际进食与饮水传感器的配置见 [household-diet.md](./household-diet.md)。手动日志应明确标记为记录者填写；机器出粮量、检测到的摄入量和饮水量分别展示。

## 验收边界

本次做了本地账本和卡片消息模拟，并在 Home Assistant 2026.11.3 核心上使用真实用户权限、服务注册与状态机和虚拟按钮/传感器验证并发、限额、重启、迟到报告及管理员恢复；没有连接真实设备、联系厂商云或发出任何真实出粮指令。安装方仍需用禁用物理输出的测试适配器完成 HA 版本兼容、权限、断网、并发、重启和跨日验收，再在管理员监督下验证固定命令与可靠的实际报告。没有可靠报告或份量边界时保持只读。
