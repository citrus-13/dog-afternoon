# 可选 Aqara C1 遥测转换器：仍待真机验收

将 `custom_components/dog_afternoon_c1` 复制到 Home Assistant 的 `config/custom_components/`，配置 MQTT 和下方 YAML 后重启。家庭面板还需安装[参考实体配置](packages/sheepdog-mqtt-reference.yaml)。转换器**只发布遥测，不发送出粮指令，也不修改设备设置**。保留已有喂食计划；设备累计量包括各种来源的出粮，应用上限只约束本应用的请求，累计量增加本身不能证明是哪次请求造成的。

```yaml
# Home Assistant configuration.yaml，或其引用的 package
dog_afternoon_c1:
  state_topic: zigbee2mqtt/sheepdog_feeder
  device_availability_topic: zigbee2mqtt/sheepdog_feeder/availability
  bridge_availability_topic: zigbee2mqtt/bridge/state
  output_topic: household/sheepdog_feeder/qualified_report
  calibration_confirmed: true # 仅在实际称量校准并核对设置后填写 true
  serving_size: 2             # 示例：必须与真实设备一致
  portion_weight: 10          # 示例：每份克数，不代表内置电子秤
  max_age_seconds: 28800      # 8 小时；控制器与 MQTT 实体过期时间应一致
```

参考配置的 `portion_grams` 必须等于 `serving_size × portion_weight`；修改时同步核对所有相关设置。首次启用需收到真实设备报告的份数、每份重量及 `error: false`。连接连续正常时，这些设置证明保留到其改变或被撤销，不要求设备每隔几分钟重复上报静态设置。

冷启动需要：桥接器与设备在线提示、启动后的非保留实时设备报告、同日本机累计量基线，以及随后一次正向增量。**收到保留的 ONLINE 只作为连接提示，不能单独启用出粮；保留或实时 OFFLINE 都立即撤销资格。** 错误、校准设置不符、累计量过期、断线、重复或乱序报告、保留的原始数据报告，都会撤销资格并清除基线。转换器不会为了完成初始化自行出粮；等待正常上报、已有计划执行，或另行授权的有人看护真机测试。

## Zigbee2MQTT 前提

建议使用专用 Zigbee2MQTT 桥接器，并核对以下配置：

```yaml
# Zigbee2MQTT configuration.yaml，不是 Home Assistant 配置
advanced:
  cache_state: false
  cache_state_send_on_startup: false
  last_seen: ISO_8601
availability:
  enabled: true
devices:
  '0xYOUR_REAL_IEEE_ADDRESS': # 替换为真实设备地址
    friendly_name: sheepdog_feeder
    retain: false
    optimistic: false
```

**不要直接将 `advanced` 变更粘贴到共享桥接器。** 关闭状态缓存会改变该桥接器上所有设备的消息内容，可能影响依赖缓存的标准 Home Assistant 自动发现集成。单个设备的 `retain`、`optimistic` 设置不能替代关闭缓存的前提。若采用单设备替代方案，必须另行验证能区分真实上报的原始消息通道；本转换器不声称未公开支持的单设备 `cache_state` 参数有效。无法满足前提时保持停用。参阅 [Zigbee2MQTT 全部设置](https://www.zigbee2mqtt.io/guide/configuration/all-settings.html)及[设备选项](https://www.zigbee2mqtt.io/guide/configuration/devices-groups.html)。

## 时间、估算与跨日

`weight_per_day` 是设备报告的按份重估算克数，不是碗内实测重量或狗狗已吃重量。`last_seen` 是收到 Zigbee 消息的时间，**不是设备原生出粮时间**。转换后的 `last_dispensed` 表示“首次观察到累计量正向增加的消息接收时间”。拒绝缺失时区、过期、超前超过 2 秒、非递增及早于本次启动的时间戳；普通消息或定时器不能刷新累计量证明或虚构出粮时间。来源：[C1 公开字段说明](https://www.zigbee2mqtt.io/devices/ZNCWWSQ01LM.html)。

两端时钟及 Home Assistant 时区必须正确，并须通过真机验证 C1 每日归零时间与本地午夜一致。默认 8 小时窗口允许正常两餐间隔，可按已验证的上报频率设置为 30–86400 秒；累计量仍必须属于本地当天。窗口越长，尚未上报的硬件问题可能越晚被发现；明确收到 OFFLINE 或错误仍立即撤销。每 5 秒检查一次过期，MQTT 实体也有独立过期机制。

**连续正常连接跨过午夜时**，若前一天已有合格且尚未过期的证明，收到当天真实的 **0 克报告**后，可保留昨天最后一次已知出粮时间，让家庭正常申请早餐。仅到午夜不会自动填写 0，也不会编造早餐已出粮。冷启动、断线、旧证明过期，或新一天首次报告不是 0 时，仍需新基线及随后正向增量；没有真实午夜归零报告的设备适用这一保守回退。

## 输出与验收边界

转换器以非保留 JSON 发布到 `household/sheepdog_feeder/qualified_report`。合格消息包含 `report_kind: device_report`、`daily_grams`、`measurement_basis: portion_estimate`、`local_date`、`reported_at`、`last_dispensed`、在线/配置确认标志、错误状态和校准份数。撤销消息使用 `report_kind: unavailable`，同时将资格标志设为 false。该主题不得同时接入其他发布者。

需保护 MQTT 发布权限：检查可以识别过期、重复与乱序消息，但无法鉴别伪造全新时间戳的恶意消息。转换器重启后不恢复旧合格状态。

**仍待真实 C1／固件／Zigbee2MQTT 组合验收**：原始上报频率、关闭缓存后的校准与错误报告、午夜归零、断线恢复、卡粮错误及实际每份称量。模拟测试与 Home Assistant API 验证不等于硬件验收。缺少必要真实报告时保持不可用，不应为点亮按钮而放宽条件。开发过程没有配对、修改或操作任何实体设备。
