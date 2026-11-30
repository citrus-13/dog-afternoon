# MQTT 参考适配器：固定命令、明确报告契约

[packages/sheepdog-mqtt-reference.yaml](./packages/sheepdog-mqtt-reference.yaml) 会创建后端需要的按钮、日累计、上次出粮报告和在线实体，示例绑定游戏内 `sheepdog`。它不会在启动、收到报告或定时器触发时出粮。只有家庭确认经过后端校验后才按一次固定按钮。

**当前是已验证配置与捕获测试的参考接口，设备资格仍待验证。不是已能直接用于 Aqara C1 的成品驱动。** 没有真实设备证据时不要把原生 Zigbee2MQTT 数据直接转成 `qualified_report`，也不要把字段伪造为已验证。

## 一个明确的真实命令

Aqara C1 / ZNCWWSQ01LM 由 Zigbee2MQTT 暴露 `feed: START`；参考按钮只向固定的 `zigbee2mqtt/sheepdog_feeder/set` 发布 `{"feed":"START"}`，QoS 0、非 retained、不自动重试。该模型还暴露日份数、日重量、份量配置和故障标志。份量配置不是秤：使用 `portion_weight × 份数` 的克数必须标成估算。[设备官方集成页](https://www.zigbee2mqtt.io/devices/ZNCWWSQ01LM.html)

示例预设 2 份、每份 10 g，与服务器每次 20 g 预算一致。配置前必须核对自家设备和食品；改变这两项时同步修改模板与服务器配置。程序不会替用户改变设备份量、模式或计划。

## 为什么没有直接把原生 C1 payload 当成可信完整日报

文档没有给出设备真实出粮时间、日报所属日期或喂食事件的唯一 ID；相关计数不支持 `/get` 查询。Zigbee2MQTT 默认缓存会把旧字段合并到后来的消息中，因此收到新 MQTT 消息或更新 `last_seen` 不能证明日累计刚刚重新测量。[缓存设置说明](https://www.zigbee2mqtt.io/guide/configuration/all-settings.html#cache-state)

Aqara C1 可使用随附的 [出粮报告转换器](./aqara-c1.md)。其他网关也可以按下列格式提供设备报告。安装后，请对照实物验证出粮事件、累计量和断线时的表现，然后启用实体控制。

## 合格报告契约

固定输入主题：`household/sheepdog_feeder/qualified_report`。禁止将 `/set` 命令回声、按钮时间、HA 状态更新时间或纯心跳当成下面的报告。

```json
{
  "report_kind": "device_report",
  "daily_grams": 40,
  "measurement_basis": "portion_estimate",
  "local_date": "2026-11-30",
  "reported_at": "2026-11-30T12:30:00+01:00",
  "last_dispensed": "2026-11-30T12:29:57+01:00",
  "feeder_online": true,
  "configuration_verified": true,
  "error": false,
  "serving_size": 2,
  "portion_weight": 10
}
```

- `daily_grams` 是同一喂食器当天所有来源累计值。若只是设备份数乘设定份重，`measurement_basis` 必须为 `portion_estimate`，面板会明确显示估算。服务器限制的是这套配置的克数预算，不能声称真实称重精度。真正独立称重才可用 `measured`。
- `local_date` 是设备日报所属的 HA 本地日期，必须验证设备时区与午夜清零语义；不能直接用收到消息时的日期替代。
- `reported_at` 是**这一完整日报**真正由设备报告的时间，带时区。重发旧值、broker 保留消息和缓存字段不能刷新它。
- `last_dispensed` 来自实际出粮报告。若硬件只提供计数，需先验证计数增长对应实际出粮，并明确采用事件接收时间而非精确设备时刻；首次快照和同值重发不产生出粮事件。不能用推测时间把缺失基线填满。
- 配置验证字段必须来自真实设备状态和已核验的固定份量参数。设备原有计划与物理按钮可以保留；该应用限额只控制自身发出的请求，设备日总量应包含所有来源。并发的手动或计划出粮无法被本应用预先拦截，也无法仅凭计数增长归因到某一次指令。不要为了通过模板写常量 `true`。

## 可达性与合理的新鲜度

同时订阅 Zigbee2MQTT 的 bridge 状态和设备 `/availability`，两者都必须在线；后者需在 Zigbee2MQTT 启用。设备可达性与日报新鲜度分别核对：在线消息不能刷新日报时间。[Zigbee2MQTT availability](https://www.zigbee2mqtt.io/information/availability.html)

示例中，当天的出粮累计在最近一次有效回报后的 8 小时内可用。若你家的设备定期报告，可以缩短时限。日期改变、离线或等待本次出粮回报超时，都需要重新核对。设备在线不会刷新旧日报的时间。

## 安装与验收

1. 保留普通只读卡片，并按主 README 安装后端。HA 已连接家庭 MQTT broker；不把 broker 密码写入本仓库文件。
2. 在 HA 配置目录创建 `packages/`，复制参考 YAML；在 `configuration.yaml` 启用 `homeassistant: packages: !include_dir_named packages`。若已有配置，把键合并到原段中，避免重复顶层键。
3. 按真实设备名称改固定主题和份量参数。原生 C1 报告不能直接作为合格输入；先完成上面的设备资格验证。
4. 先用与物理 broker 隔离的测试环境捕获固定命令，模拟重复请求、离线、过期、迟到报告、HA 重启和午夜。不要把测试 payload 发布到已接实体设备的主题。
5. 核对新实体 ID；HA 若已有同名实体，可能自动后缀改名，需同步后端和卡片。卡片示例：

```yaml
type: custom:dog-afternoon-card
last_dispensed: sensor.dog_afternoon_sheepdog_last_dispensed
daily_amount: sensor.dog_afternoon_sheepdog_daily_grams
dog_id: sheepdog
meal_status: sensor.dog_afternoon_sheepdog
```

保留管理员核对与不重试机制。实物份量、设备报告可信度与家庭其他出粮入口仍需真实环境验收；参考接口测试成功不等于设备已接通。
