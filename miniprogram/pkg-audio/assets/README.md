# 打卡音效文件清单

把生成好的童声 mp3 放到本目录（`miniprogram/pkg-audio/assets/`），文件名严格按下表。
缺文件不会报错，只是打卡时不出声。

## 建议规格
- 格式 mp3，单条时长约 1~2 秒
- 单条几十 KB（注意小程序主包 2MB 上限，超了就改放云存储）
- 童声念文字即可，**emoji 不用念**（下表「朗读文本」已去掉 emoji）

## 鼓励语音频（与代码 ENCOURAGEMENTS 下标一一对应）

> ✅ 20 条已全部就位。代码里 `AVAILABLE_ENCOURAGE_COUNT` 已绑定
> `ENCOURAGEMENTS.length`，以后增删话术会自动同步，无需手改常量——
> 但**新增话术时记得补上对应的 `encourage_<下标>.mp3`**，否则该条静默。

| 文件名 | 朗读文本 | 状态 |
|---|---|---|
| `encourage_0.mp3`  | 真棒！继续加油 | ✅ 已就位 |
| `encourage_1.mp3`  | 太厉害了，给你点赞 | ✅ 已就位 |
| `encourage_2.mp3`  | 你做到了！ | ✅ 已就位 |
| `encourage_3.mp3`  | 了不起的小朋友！ | ✅ 已就位 |
| `encourage_4.mp3`  | 坚持就是胜利 | ✅ 已就位 |
| `encourage_5.mp3`  | 今天又进步了一点点 | ✅ 已就位 |
| `encourage_6.mp3`  | 超级棒，继续保持！ | ✅ 已就位 |
| `encourage_7.mp3`  | 你是最闪亮的星 | ✅ 已就位 |
| `encourage_8.mp3`  | Great job! | ✅ 已就位 |
| `encourage_9.mp3`  | Well done! | ✅ 已就位 |
| `encourage_10.mp3` | You're amazing! | ✅ 已就位 |
| `encourage_11.mp3` | Keep it up! | ✅ 已就位 |
| `encourage_12.mp3` | So proud of you! | ✅ 已就位 |
| `encourage_13.mp3` | Awesome work! | ✅ 已就位 |
| `encourage_14.mp3` | You nailed it! | ✅ 已就位 |
| `encourage_15.mp3` | Fantastic! | ✅ 已就位 |
| `encourage_16.mp3` | 每一步都算数 | ✅ 已就位 |
| `encourage_17.mp3` | 今天的你很努力 | ✅ 已就位 |
| `encourage_18.mp3` | 继续闪闪发光吧 | ✅ 已就位 |
| `encourage_19.mp3` | High five! | ✅ 已就位 |

## 失败音 + 背景音

| 文件名 | 用途 |
|---|---|
| `fail.mp3` | 取消打卡时播放的简短“泄气/失败”提示音（已添加） |
| `bg.m4a`   | 背景音乐，首页🎵开关控制，**循环播放**。单声道 AAC 56kbps（约 160KB，满足上传检查 ≤200KB） |

## 重要：改鼓励语文案时
`encourage_<下标>.mp3` 与 `data.ts` 里 `ENCOURAGEMENTS` 数组的下标绑定。
如果调整了数组顺序或增删条目，对应下标的音频也要同步替换，否则会念错。
