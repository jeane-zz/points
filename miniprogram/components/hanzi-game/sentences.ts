// 短句选字题库：面向 5~7 岁的儿童短句，每句只出现一次目标字（展示时把目标字挖空成横线）。
// 题库按字索引；新增字卡时补上对应短句即可自动进入「短句选字」题型。

export const SENTENCE_BLANK = '＿'

export const SENTENCE_BANK: Record<string, string[]> = {
  一: ['我有一只小兔子。', '我们一起去公园玩。'],
  二: ['我们小组得了第二名。', '钟面上有十二个数字。'],
  三: ['三只小鸟在树上唱歌。', '妈妈买了三个大苹果。'],
  四: ['一年有四个季节。', '小猫有四条腿。'],
  五: ['我有五个手指头。', '五星红旗真美丽。'],
  六: ['六月的荷花开得真好。', '我早上六点起床。'],
  七: ['雨后天空有七色彩虹。', '一个星期有七天。'],
  八: ['八只小鸭子在池塘里游泳。', '爸爸晚上八点回家。'],
  天: ['蓝蓝的天空飘着白云。', '明天我们去动物园玩。'],
  地: ['地上长满了绿绿的小草。', '小树苗在土里慢慢地长高。'],
  人: ['公园里有很多人在散步。', '春节时全家人一起吃饺子。'],
  日: ['今天是妈妈的生日。', '日出的时候天边红红的。'],
  月: ['天上的月亮像小船。', '一年有十二个月。'],
  水: ['小鱼在水里快活地游泳。', '我口渴了，想喝一杯水。'],
  火: ['火车呜呜地开过来了。', '冬天我们围在火炉旁取暖。'],
  山: ['远处有一座高高的山。', '小山羊在草地上吃青草。'],
}

// 随机取一条含目标字的短句；没有可用短句时返回 null（该题不出短句题型）
export function pickSentence(char: string): string | null {
  const list = SENTENCE_BANK[char]
  if (!list || !list.length) return null
  const valid = list.filter((s) => s.includes(char))
  if (!valid.length) return null
  return valid[Math.floor(Math.random() * valid.length)]
}

// 把短句中的目标字挖空；其余文字保持不变
export function blankSentence(sentence: string, char: string): string {
  return sentence.split(char).join(SENTENCE_BLANK)
}
