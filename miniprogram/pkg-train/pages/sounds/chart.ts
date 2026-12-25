// 红字只用于举例，播放时始终按卡片 ID 选取已确认的原声。
function sounds(level: 1 | 2 | 3, pairs: string) {
  return pairs.split(' ').map(pair => {
    const label = pair.slice(0, -1)
    return { id: 'L' + level + ':' + label, label, example: pair.slice(-1) }
  })
}

export const groups = [
  {
    key: 'initials', title: '一、声母（23个）',
    items: sounds(1, 'b播 p坡 m摸 f佛 d得 t特 n讷 l勒 g哥 k科 h喝 j鸡 q七 x西 zh织 ch吃 sh狮 r日 z资 c刺 s丝 y衣 w屋'),
  },
  {
    key: 'simple', title: '二、单韵母（6个）',
    items: sounds(2, 'a阿 o哦 e鹅 i依 u乌 ü鱼'),
  },
  {
    key: 'compound', title: '三、复韵母（8个） 特殊韵母 er（1个）',
    items: sounds(2, 'ai哎 ei诶 ui喂 ao奥 ou鸥 iu优 ie叶 üe约 er耳'),
  },
  {
    key: 'front', title: '四、前鼻韵母（5个）',
    items: sounds(2, 'an安 en恩 in因 un温 ün晕'),
  },
  {
    key: 'back', title: '五、后鼻韵母（4个）',
    items: sounds(2, 'ang昂 eng灯 ing英 ong钟'),
  },
  {
    key: 'whole', title: '六、整体认读音节（16个）',
    items: sounds(3, 'zhi织 chi吃 shi狮 ri日 zi资 ci刺 si丝 yi衣 wu屋 yu迂 ye耶 yue月 yuan元 yin因 yun晕 ying英'),
  },
]
