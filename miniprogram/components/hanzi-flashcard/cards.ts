// 汉字闪卡详卡种子数据（本地静态；云端 hanziCards 集合下发后优先于本文件）。
// 纯学习内容：不写库、不计分、不挂钩打卡/积分；题型与字段可扩展。
// 字序与档位见 wordbank.ts，加载与缓存见 utils/hanzi-content.ts。
export interface HanziCard {
  char: string;
  pinyin: string;
  meaning: string;
  words: string[]; // 组词示例
  emoji: string;   // 对应图案（看图识字 / 配对玩法共用）
  example: string; // 例句（闪卡背面展示）
}

export const HANZI_CARDS: HanziCard[] = [
  { char: '一', pinyin: 'yī', meaning: '数字一的「一」，一个、第一', words: ['一个', '一天', '第一'], emoji: '1️⃣', example: '雨后的山巅之上，一轮红日正缓缓从云海间升起。' },
  { char: '二', pinyin: 'èr', meaning: '数字二的「二」，二个、第二', words: ['二个', '二月', '第二'], emoji: '2️⃣', example: '这场筹备了数月的活动最终定在下周二正式举办。' },
  { char: '三', pinyin: 'sān', meaning: '数字三的「三」，三个、第三', words: ['三个', '三月', '第三'], emoji: '3️⃣', example: '这家老字号面馆的招牌三鲜面，吃过的客人都赞不绝口。' },
  { char: '四', pinyin: 'sì', meaning: '数字四的「四」，四个、第四', words: ['四个', '四月', '第四'], emoji: '4️⃣', example: '这家书店的四楼陈列着不少绝版的儿童绘本。' },
  { char: '五', pinyin: 'wǔ', meaning: '数字五的「五」，五个、第五', words: ['五个', '五月', '第五'], emoji: '5️⃣', example: '这幅古朴的画作右下角钤着一方刻有五字的朱红小印。' },
  { char: '六', pinyin: 'liù', meaning: '数字六的「六」，六个、第六', words: ['六个', '六月', '第六'], emoji: '6️⃣', example: '这家老字号糕点铺的桂花糕六块钱就能买到满满一盒。' },
  { char: '七', pinyin: 'qī', meaning: '数字七的「七」，七个、第七', words: ['七个', '七月', '第七'], emoji: '7️⃣', example: '这座古寺始建于距今七百多年的南宋时期。' },
  { char: '八', pinyin: 'bā', meaning: '数字八的「八」，八个、第八', words: ['八个', '八月', '第八'], emoji: '8️⃣', example: '这款老式腕表的表盘上均匀分布着八个精致的罗马数字。' },
  { char: '天', pinyin: 'tiān', meaning: '天空的「天」，一天、今天', words: ['天空', '今天', '天气'], emoji: '🌤️', example: '傍晚时分，成群归鸟掠过被晚霞染成暖橙色的天际。' },
  { char: '地', pinyin: 'dì', meaning: '大地的「地」，土地、地面', words: ['大地', '土地', '地方'], emoji: '🌍', example: '春雨过后，湿润的草地上冒出了许多嫩白的小蘑菇。' },
  { char: '人', pinyin: 'rén', meaning: '人们的「人」，大人、家人', words: ['人们', '大人', '家人'], emoji: '🧑', example: '山间小径上的行人正慢悠悠欣赏着沿途的秋景。' },
  { char: '日', pinyin: 'rì', meaning: '太阳的「日」，日子、日出', words: ['日出', '生日', '日子'], emoji: '☀️', example: '山林间的日出景色，总能抚平人内心积攒多日的烦躁。' },
  { char: '月', pinyin: 'yuè', meaning: '月亮的「月」，月光、月份', words: ['月亮', '月光', '月儿'], emoji: '🌙', example: '夜幕低垂时，一轮皎洁的明月悄悄挂上了梢头。' },
  { char: '水', pinyin: 'shuǐ', meaning: '水的「水」，喝水、河水', words: ['喝水', '河水', '水果'], emoji: '💧', example: '清冽的山泉水顺着岩石缝隙缓缓淌进小水潭里。' },
  { char: '火', pinyin: 'huǒ', meaning: '火苗的「火」，火车、大火', words: ['火车', '火苗', '灯火'], emoji: '🔥', example: '秋日的傍晚，几簇暖融融的篝火在山脚下静静燃烧着。' },
  { char: '山', pinyin: 'shān', meaning: '山的「山」，大山、山羊', words: ['大山', '山羊', '山水'], emoji: '⛰️', example: '远处的山被薄雾笼罩，像蒙了一层轻柔的白纱。' },
]
