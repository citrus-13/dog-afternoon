# 家庭共享的饮食记录

在同一个家庭仪表盘上，家人可以查看这只狗的食量参考、机器今天出了多少粮，以及已接入的食盆秤和饮水机报告的摄入量。打开普通游戏链接时，饮食手账保存在当前浏览器。

把 `household-diet.js` 和 `diet-estimate.js` 复制到 Home Assistant 的 `www/`，与 `dog-afternoon-card.js` 放在同一目录。在原卡片 YAML 中填写家庭共用资料。下面仅是演示用数值，请按自家狗和包装上的食物热量填写。

```yaml
type: custom:dog-afternoon-card
last_dispensed: sensor.feeder_last_feeding
daily_amount: sensor.feeder_dispensed_today_g
diet:
  name: 我家的狗
  birth_date: "2021-03-15"
  weightKg: 10
  activity: normal
  neutered: true
  kcalPer100g: 360
  moisturePct: 9
  eaten_today: sensor.dog_eaten_today_g
  water_today: sensor.dog_drank_today_ml
```

活动量选 `low`、`normal` 或 `high`（一般较活跃的家犬）。月龄按出生日期和家庭时区计算。12 至未满 24 月的狗需额外填写 `growing: true`（仍在生长）或 `growing: false`（已成年）。参考量适用于健康、已断奶的家犬。总水量包括食物中的水，全天保持新鲜饮水可用。

`daily_amount` 必须是机器当天实际报告的累计出粮克数。`eaten_today` 和 `water_today` 可以省略；填写时，请选择专属于这只狗的当天累计食盆摄入（g）和饮水（mL）传感器。传感器若提供 `local_date`，用该日期核对；否则核对 Home Assistant 的 `last_updated`。配置的计数器须在家庭当地午夜重置。多只狗共用的普通食盆无法区分每只狗吃了多少。

家庭页根据机器出粮计算相对食量参考的余量。零食、手动加到其他碗里的粮、其他水源都要另行考虑。要启用实体出粮，请另外按[家庭喂食器说明](./README.md)配置设备和家庭每日上限。更改参考食谱不会自动更改喂食器的份量或上限。
