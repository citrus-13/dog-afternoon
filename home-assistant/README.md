# 在家庭面板里看喂食记录

卡片把狗狗午后和实体喂食器的上次出粮时间放在同一页，也可以显示当天累计出粮量。面板开着时，设备新报告一次出粮，空闲的虚拟狗会朝碗的方向听一下。游戏里的「放饭」只喂虚拟狗。卡片只读取记录。家里宠物实际吃了多少，需要机器另有进食监测。

1. 在 Home Assistant 确认喂食器有代表**上次实际出粮**的时间传感器。例如 Whisker Feeder-Robot 的实体名是 Last feeding。记下自己设备的实体 ID。[设备实体说明](https://www.home-assistant.io/integrations/litterrobot/#feeder-robot)
2. 把同目录的 [dog-afternoon-card.js](./dog-afternoon-card.js) 下载到 Home Assistant 配置目录下的 `www/`。在仪表盘资源中添加 `/local/dog-afternoon-card.js`，类型选 JavaScript 模块。[资源注册说明](https://developers.home-assistant.io/docs/frontend/custom-ui/registering-resources/)
3. 在自己的仪表盘添加手动卡片，替换示例实体。只有时间传感器时，省略最后一行。

```yaml
type: custom:dog-afternoon-card
last_dispensed: sensor.feeder_last_feeding
daily_amount: sensor.feeder_food_dispensed_today
```

用设备原有的喂食计划核对时间。设备或家庭面板离线时，卡片会显示记录不可用。与家人分享普通游戏链接只会打开游戏。家庭面板保留传感器数据和登录凭据，嵌入的游戏仅接收一次动作提示。
