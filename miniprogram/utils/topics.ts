// 互动话题库：支持「睡前聊天」「古诗」「英语」三个分类。
// TopicBag 保证每个分类在轮完所有话题前不重复。

// ─────── 分类一：睡前聊天话题（60 条）───────
export const CHAT_TOPICS: string[] = [
  '今天一整天，哪件事让你最开心？',
  '今天有没有人对你特别好，是谁呀？',
  '今天吃到最好吃的一口东西是什么？',
  '今天你帮谁忙了？心里是不是美滋滋的？',
  '今天看到什么可爱的小东西了？小花、小虫子都可以说',
  '今天爸爸妈妈或者老师，因为什么事夸你了？',
  '今天出门看见好看的云朵或者晚霞了吗？长什么样？',
  '和小伙伴一起玩的时候，什么时候玩得最尽兴？',
  '今天有没有摸到毛茸茸、软乎乎的小东西？',
  '今天有没有一件小事，让你偷偷开心好久？',
  '今晚你想做什么好玩的美梦？',
  '如果梦里能随便去玩，你最想去哪里？',
  '梦里想抱着哪个玩偶、小动物一起玩？',
  '梦里想吃什么甜甜的小零食？',
  '梦里要是能飞，你想飞到云朵上还是月亮上？',
  '你觉得小猫小狗睡觉的时候会梦到什么？',
  '要是梦里有一座棉花做的小房子，里面要放什么？',
  '梦里最想见到谁呀？',
  '躺在云朵上睡觉，是不是软乎乎特别舒服？',
  '如果睡醒之后，梦里的事情都能变成真的，你开心吗？',
  '爸爸妈妈做什么事的时候，你感觉最幸福？',
  '床上你最喜欢哪个小玩偶，为啥特别喜欢它？',
  '现在想抱一抱家里哪个玩偶？',
  '明天你想帮爸爸妈妈做点什么小事？',
  '晚上躺在床上跟我们聊天，你开心吗？',
  '家里谁最温柔，你最爱跟他一起玩什么？',
  '如果要送爸爸妈妈礼物，你准备送什么？',
  '咱们卧室里，你最喜欢哪个小物件？',
  '一家人待在一起，什么时候最快乐？',
  '现在有没有悄悄话，只想偷偷跟爸爸妈妈说？',
  '幼儿园里，你最想跟谁坐在一起吃饭呀？',
  '如果幼儿园养一只小宠物，你希望是小兔还是小鸡？',
  '今天在幼儿园，你有没有帮老师做点小事呀？',
  '幼儿园里哪个角落，是你最喜欢待的地方？',
  '明天幼儿园户外活动，你最想玩什么？',
  '你画过最好看的一幅画，上面画了什么呀？',
  '幼儿园里有没有小朋友，是你最要好的搭档？',
  '排队做操的时候，你最喜欢站在谁旁边？',
  '幼儿园门口，你最喜欢哪个保安叔叔跟你打招呼？',
  '如果明天幼儿园开派对，你最想吃到什么好吃的？',
  '明天一睁开眼睛，第一件想做的事是什么？',
  '下周想跟爸爸妈妈一起做什么好玩的小事？',
  '如果有一颗能实现愿望的小星星，你想许什么愿？',
  '你最喜欢摸什么软软暖暖的东西？小被子、小熊都算',
  '如果有一个只属于你的小角落，你想怎么布置？',
  '摸到什么东西的时候，你不会害怕，心里很踏实？',
  '明天最想见到哪个好朋友？',
  '如果有一朵永远不会凋谢的小花，你要放在哪里？',
  '什么样的抱抱，抱着最舒服、最安心？',
  '现在轻轻闭上眼睛，脑子里第一个想到好玩的东西是什么？',
  '明天去幼儿园，你最想先玩哪个玩具？',
  '今天的饭菜，你最喜欢吃哪一样？',
  '今天在幼儿园，你跟哪个小朋友一起玩啦？',
  '老师今天教了你什么好听的儿歌呀？',
  '中午在幼儿园午睡，你有没有做小小的美梦？',
  '幼儿园滑滑梯，你喜欢慢慢滑还是快快滑？',
  '如果明天能带一个玩具去幼儿园，你会带哪个？',
  '你最喜欢幼儿园哪个老师，为啥喜欢她？',
  '上手工课的时候，你最爱用什么颜色画画？',
  '放学的时候，你最盼着谁来接你回家？',
]

// ─────── 分类二：古诗（50 首）───────
export const POEM_TOPICS: string[] = [
  '《静夜思》·李白\n床前明月光，疑是地上霜。\n举头望明月，低头思故乡。',
  '《春晓》·孟浩然\n春眠不觉晓，处处闻啼鸟。\n夜来风雨声，花落知多少。',
  '《登鹳雀楼》·王之涣\n白日依山尽，黄河入海流。\n欲穷千里目，更上一层楼。',
  '《悯农·其一》·李绅\n春种一粒粟，秋收万颗子。\n四海无闲田，农夫犹饿死。',
  '《悯农·其二》·李绅\n锄禾日当午，汗滴禾下土。\n谁知盘中餐，粒粒皆辛苦。',
  '《咏鹅》·骆宾王\n鹅，鹅，鹅，曲项向天歌。\n白毛浮绿水，红掌拨清波。',
  '《望庐山瀑布》·李白\n日照香炉生紫烟，遥看瀑布挂前川。\n飞流直下三千尺，疑是银河落九天。',
  '《早发白帝城》·李白\n朝辞白帝彩云间，千里江陵一日还。\n两岸猿声啼不住，轻舟已过万重山。',
  '《绝句》·杜甫\n两个黄鹂鸣翠柳，一行白鹭上青天。\n窗含西岭千秋雪，门泊东吴万里船。',
  '《江雪》·柳宗元\n千山鸟飞绝，万径人踪灭。\n孤舟蓑笠翁，独钓寒江雪。',
  '《游子吟》·孟郊\n慈母手中线，游子身上衣。\n临行密密缝，意恐迟迟归。\n谁言寸草心，报得三春晖。',
  '《风》·李峤\n解落三秋叶，能开二月花。\n过江千尺浪，入竹万竿斜。',
  '《咏柳》·贺知章\n碧玉妆成一树高，万条垂下绿丝绦。\n不知细叶谁裁出，二月春风似剪刀。',
  '《清明》·杜牧\n清明时节雨纷纷，路上行人欲断魂。\n借问酒家何处有，牧童遥指杏花村。',
  '《元日》·王安石\n爆竹声中一岁除，春风送暖入屠苏。\n千门万户曈曈日，总把新桃换旧符。',
  '《九月九日忆山东兄弟》·王维\n独在异乡为异客，每逢佳节倍思亲。\n遥知兄弟登高处，遍插茱萸少一人。',
  '《赠汪伦》·李白\n李白乘舟将欲行，忽闻岸上踏歌声。\n桃花潭水深千尺，不及汪伦送我情。',
  '《望天门山》·李白\n天门中断楚江开，碧水东流至此回。\n两岸青山相对出，孤帆一片日边来。',
  '《黄鹤楼送孟浩然之广陵》·李白\n故人西辞黄鹤楼，烟花三月下扬州。\n孤帆远影碧空尽，唯见长江天际流。',
  '《小儿垂钓》·胡令能\n蓬头稚子学垂纶，侧坐莓苔草映身。\n路人借问遥招手，怕得鱼惊不应人。',
  '《村居》·高鼎\n草长莺飞二月天，拂堤杨柳醉春烟。\n儿童散学归来早，忙趁东风放纸鸢。',
  '《所见》·袁枚\n牧童骑黄牛，歌声振林樾。\n意欲捕鸣蝉，忽然闭口立。',
  '《小池》·杨万里\n泉眼无声惜细流，树阴照水爱晴柔。\n小荷才露尖尖角，早有蜻蜓立上头。',
  '《池上》·白居易\n小娃撑小艇，偷采白莲回。\n不解藏踪迹，浮萍一道开。',
  '《夜宿山寺》·李白\n危楼高百尺，手可摘星辰。\n不敢高声语，恐惊天上人。',
  '《古朗月行》·李白\n小时不识月，呼作白玉盘。\n又疑瑶台镜，飞在青云端。',
  '《梅花》·王安石\n墙角数枝梅，凌寒独自开。\n遥知不是雪，为有暗香来。',
  '《题西林壁》·苏轼\n横看成岭侧成峰，远近高低各不同。\n不识庐山真面目，只缘身在此山中。',
  '《望洞庭》·刘禹锡\n湖光秋月两相和，潭面无风镜未磨。\n遥望洞庭山水翠，白银盘里一青螺。',
  '《饮湖上初晴后雨》·苏轼\n水光潋滟晴方好，山色空蒙雨亦奇。\n欲把西湖比西子，淡妆浓抹总相宜。',
  '《惠崇春江晚景》·苏轼\n竹外桃花三两枝，春江水暖鸭先知。\n蒌蒿满地芦芽短，正是河豚欲上时。',
  '《夏日绝句》·李清照\n生当作人杰，死亦为鬼雄。\n至今思项羽，不肯过江东。',
  '《三衢道中》·曾几\n梅子黄时日日晴，小溪泛尽却山行。\n绿阴不减来时路，添得黄鹂四五声。',
  '《忆江南》·白居易\n江南好，风景旧曾谙。\n日出江花红胜火，春来江水绿如蓝。\n能不忆江南？',
  '《泊船瓜洲》·王安石\n京口瓜洲一水间，钟山只隔数重山。\n春风又绿江南岸，明月何时照我还。',
  '《书湖阴先生壁》·王安石\n茅檐长扫净无苔，花木成畦手自栽。\n一水护田将绿绕，两山排闼送青来。',
  '《六月二十七日望湖楼醉书》·苏轼\n黑云翻墨未遮山，白雨跳珠乱入船。\n卷地风来忽吹散，望湖楼下水如天。',
  '《示儿》·陆游\n死去元知万事空，但悲不见九州同。\n王师北定中原日，家祭无忘告乃翁。',
  '《秋夜将晓出篱门迎凉有感》·陆游\n三万里河东入海，五千仞岳上摩天。\n遗民泪尽胡尘里，南望王师又一年。',
  '《四时田园杂兴》·范成大\n昼出耘田夜绩麻，村庄儿女各当家。\n童孙未解供耕织，也傍桑阴学种瓜。',
  '《稚子弄冰》·杨万里\n稚子金盆脱晓冰，彩丝穿取当银钲。\n敲成玉磬穿林响，忽作玻璃碎地声。',
  '《村晚》·雷震\n草满池塘水满陂，山衔落日浸寒漪。\n牧童归去横牛背，短笛无腔信口吹。',
  '《游园不值》·叶绍翁\n应怜屐齿印苍苔，小扣柴扉久不开。\n春色满园关不住，一枝红杏出墙来。',
  '《墨梅》·王冕\n吾家洗砚池头树，朵朵花开淡墨痕。\n不要人夸好颜色，只留清气满乾坤。',
  '《石灰吟》·于谦\n千锤万凿出深山，烈火焚烧若等闲。\n粉骨碎身浑不怕，要留清白在人间。',
  '《竹石》·郑燮\n咬定青山不放松，立根原在破岩中。\n千磨万击还坚劲，任尔东西南北风。',
  '《山行》·杜牧\n远上寒山石径斜，白云生处有人家。\n停车坐爱枫林晚，霜叶红于二月花。',
  '《江南春》·杜牧\n千里莺啼绿映红，水村山郭酒旗风。\n南朝四百八十寺，多少楼台烟雨中。',
  '《鹿柴》·王维\n空山不见人，但闻人语响。\n返景入深林，复照青苔上。',
  '《送元二使安西》·王维\n渭城朝雨浥轻尘，客舍青青柳色新。\n劝君更尽一杯酒，西出阳关无故人。',
]

// ─────── 分类三：英语常用句（200 句）───────
export const WORD_TOPICS: string[] = [
  // —— 问候与礼貌（1-20）——
  'Hello!\n你好！',
  'Good morning!\n早上好！',
  'Good afternoon!\n下午好！',
  'Good evening!\n晚上好！',
  'Good night!\n晚安！',
  'Goodbye!\n再见！',
  'See you later!\n回头见！',
  'Nice to meet you.\n很高兴认识你。',
  'How are you?\n你好吗？',
  'I\'m fine, thank you.\n我很好，谢谢。',
  'How do you do?\n你好！',
  'Welcome!\n欢迎！',
  'Please.\n请。',
  'Thank you!\n谢谢你！',
  'You\'re welcome.\n不客气。',
  'Excuse me.\n打扰一下。',
  'I\'m sorry.\n对不起。',
  'That\'s okay.\n没关系。',
  'May I come in?\n我可以进来吗？',
  'Have a nice day!\n祝你今天愉快！',

  // —— 自我介绍（21-35）——
  'My name is Tom.\n我的名字叫汤姆。',
  'What\'s your name?\n你叫什么名字？',
  'I am five years old.\n我五岁了。',
  'How old are you?\n你几岁了？',
  'I am a boy.\n我是个男孩。',
  'I am a girl.\n我是个女孩。',
  'I am from China.\n我来自中国。',
  'Where are you from?\n你从哪里来？',
  'I like drawing.\n我喜欢画画。',
  'What do you like?\n你喜欢什么？',
  'I can sing.\n我会唱歌。',
  'Can you dance?\n你会跳舞吗？',
  'I love my family.\n我爱我的家人。',
  'I have a little dog.\n我有一只小狗。',
  'This is my friend.\n这是我的朋友。',

  // —— 家庭与人物（36-55）——
  'This is my father.\n这是我的爸爸。',
  'This is my mother.\n这是我的妈妈。',
  'I have a brother.\n我有一个哥哥。',
  'She is my sister.\n她是我的妹妹。',
  'Grandpa is reading.\n爷爷在看书。',
  'Grandma is cooking.\n奶奶在做饭。',
  'My uncle is tall.\n我的叔叔很高。',
  'My aunt is kind.\n我的阿姨很善良。',
  'The baby is cute.\n小宝宝很可爱。',
  'Who is that man?\n那个男人是谁？',
  'She is my teacher.\n她是我的老师。',
  'He is my classmate.\n他是我的同学。',
  'The boy is running.\n那个男孩在跑步。',
  'The girl is smiling.\n那个女孩在微笑。',
  'I have many friends.\n我有很多朋友。',
  'We are good friends.\n我们是好朋友。',
  'Let\'s be friends!\n我们做朋友吧！',
  'People are happy.\n人们很开心。',
  'The old man is kind.\n那位老人很慈祥。',
  'Everyone is here.\n大家都在这里。',

  // —— 身体部位（56-70）——
  'Touch your head.\n摸摸你的头。',
  'Close your eyes.\n闭上眼睛。',
  'Open your mouth.\n张开嘴巴。',
  'Wash your face.\n洗洗脸。',
  'Clap your hands.\n拍拍手。',
  'Wave your arms.\n挥挥手臂。',
  'Stamp your feet.\n跺跺脚。',
  'Shake your body.\n晃动身体。',
  'I have two ears.\n我有两只耳朵。',
  'My nose can smell.\n我的鼻子能闻到。',
  'Show me your fingers.\n让我看看你的手指。',
  'Turn your head left.\n把头转向左边。',
  'Bend your knees.\n弯弯膝盖。',
  'Wiggle your toes.\n动动脚趾。',
  'Touch your shoulders.\n碰碰你的肩膀。',

  // —— 动物（71-90）——
  'I like cats.\n我喜欢猫。',
  'The dog is cute.\n小狗很可爱。',
  'The bird can fly.\n小鸟会飞。',
  'Fish swim in water.\n鱼在水里游。',
  'The rabbit has long ears.\n兔子有长耳朵。',
  'The monkey likes bananas.\n猴子喜欢香蕉。',
  'The elephant is big.\n大象很大。',
  'The tiger is strong.\n老虎很凶猛。',
  'The panda is black and white.\n熊猫是黑白相间的。',
  'Ducks say quack quack.\n鸭子叫嘎嘎。',
  'Cows give us milk.\n奶牛给我们牛奶。',
  'The horse can run fast.\n马跑得很快。',
  'Butterflies are beautiful.\n蝴蝶很漂亮。',
  'Frogs jump very high.\n青蛙跳得很高。',
  'The lion is the king.\n狮子是百兽之王。',
  'I see a little mouse.\n我看到一只小老鼠。',
  'Pigs are lazy.\n猪很懒。',
  'The hen lays eggs.\n母鸡下蛋。',
  'Sheep have soft wool.\n绵羊有软软的羊毛。',
  'Bears sleep in winter.\n熊在冬天睡觉。',

  // —— 食物（91-110）——
  'I like apples.\n我喜欢苹果。',
  'Bananas are yellow.\n香蕉是黄色的。',
  'I want an orange.\n我想要一个橙子。',
  'Grapes are sweet.\n葡萄很甜。',
  'Watermelon is big.\n西瓜很大。',
  'Strawberries are red.\n草莓是红色的。',
  'I eat rice every day.\n我每天吃米饭。',
  'Noodles are yummy.\n面条很好吃。',
  'I like bread and milk.\n我喜欢面包和牛奶。',
  'The egg is hot.\n鸡蛋很烫。',
  'Can I have some water?\n我可以喝点水吗？',
  'I like juice.\n我喜欢果汁。',
  'Candy is sweet.\n糖果很甜。',
  'Cookies are delicious.\n饼干很好吃。',
  'I want ice cream!\n我想要冰淇淋！',
  'The soup is hot.\n汤很烫。',
  'I like chicken.\n我喜欢鸡肉。',
  'Eat more vegetables.\n多吃蔬菜。',
  'Carrots are good for you.\n胡萝卜对你有好处。',
  'The cake is for you.\n这个蛋糕是给你的。',

  // —— 颜色与形状（111-128）——
  'Red is my favorite color.\n红色是我最喜欢的颜色。',
  'The sky is blue.\n天空是蓝色的。',
  'The grass is green.\n草地是绿色的。',
  'Yellow like the sun.\n像太阳一样黄。',
  'White like snow.\n像雪一样白。',
  'Black like night.\n像夜晚一样黑。',
  'Pink flowers are pretty.\n粉色的花很漂亮。',
  'Purple is beautiful.\n紫色很美丽。',
  'What color is this?\n这是什么颜色？',
  'A circle is round.\n圆形是圆的。',
  'A square has four sides.\n正方形有四条边。',
  'A triangle has three corners.\n三角形有三个角。',
  'A star looks like this.☆\n星星看起来像这样。',
  'A heart is a shape of love.\n心形是爱的形状。',
  'The moon is round.\n月亮是圆的。',
  'The rainbow has many colors.\n彩虹有很多颜色。',
  'Orange is warm.\n橙色很温暖。',
  'Brown like chocolate.\n像巧克力一样的棕色。',

  // —— 数字与时间（129-145）——
  'One, two, three, four, five.\n一、二、三、四、五。',
  'I can count to ten.\n我能数到十。',
  'Six, seven, eight, nine, ten.\n六、七、八、九、十。',
  'How many apples?\n有多少个苹果？',
  'There are five birds.\n有五只小鸟。',
  'I have two hands.\n我有两只手。',
  'Give me one more.\n再给我一个。',
  'What time is it?\n几点了？',
  'It is seven o\'clock.\n现在七点了。',
  'Today is Monday.\n今天是星期一。',
  'Tomorrow is Sunday.\n明天是星期天。',
  'Every day is a good day.\n每一天都是好日子。',
  'Morning, noon, and night.\n早上、中午和晚上。',
  'The clock is ticking.\n时钟在滴答响。',
  'Wait a minute.\n等一下。',
  'Yesterday was fun.\n昨天很有趣。',
  'Next week is my birthday.\n下周是我的生日。',

  // —— 天气与季节（146-160）——
  'It is sunny today.\n今天天气晴朗。',
  'It is raining outside.\n外面在下雨。',
  'It is cloudy.\n天气多云。',
  'It is windy today.\n今天风很大。',
  'It is snowing!\n下雪了！',
  'The weather is nice.\n天气很好。',
  'Spring is warm.\n春天很温暖。',
  'Summer is hot.\n夏天很热。',
  'Autumn is cool.\n秋天很凉爽。',
  'Winter is cold.\n冬天很冷。',
  'I like spring flowers.\n我喜欢春天的花。',
  'Snow is white and cold.\n雪又白又冷。',
  'The sun is shining.\n太阳在照耀。',
  'Put on your coat, it\'s cold.\n穿上外套，天冷了。',
  'Look at the rainbow!\n看那道彩虹！',

  // —— 学校与学习（161-178）——
  'I go to school.\n我去上学。',
  'I like my school.\n我喜欢我的学校。',
  'Where is my book?\n我的书在哪里？',
  'Pick up your pencil.\n拿起你的铅笔。',
  'I can write my name.\n我会写自己的名字。',
  'Read after me.\n跟我读。',
  'Raise your hand.\n举起手来。',
  'Listen to the teacher.\n听老师的话。',
  'Let\'s sing a song.\n我们唱首歌吧。',
  'I can draw a house.\n我会画房子。',
  'Color the picture.\n给图片涂色。',
  'Story time!\n讲故事时间到！',
  'I like English class.\n我喜欢英语课。',
  'Homework is done.\n作业做完了。',
  'A B C D E F G.\n字母歌，唱起来。',
  'My schoolbag is heavy.\n我的书包很重。',
  'Be quiet, please.\n请安静。',
  'See you at school!\n学校见！',

  // —— 动作与游戏（179-200）——
  'Stand up.\n起立。',
  'Sit down.\n坐下。',
  'Come here.\n过来。',
  'Let\'s go!\n我们走吧！',
  'Run, run, run!\n跑起来！',
  'Jump high!\n跳高点！',
  'Walk slowly.\n慢慢走。',
  'Stop!\n停下！',
  'Turn around.\n转个圈。',
  'Smile, please.\n请笑一个。',
  'Let\'s play together!\n我们一起玩吧！',
  'Catch the ball!\n接住球！',
  'I can ride a bike.\n我会骑自行车。',
  'Hide and seek!\n捉迷藏！',
  'You win!\n你赢了！',
  'Good job!\n干得好！',
  'Try again.\n再试一次。',
  'I am so happy!\n我好开心！',
  'I love to sing and dance.\n我爱唱歌跳舞。',
  'Blow out the candles.\n吹灭蜡烛。',
  'Open the door.\n开门。',
  'Close the window.\n关窗。',
]

// ─────── 统一分类与洗牌袋 ───────
export type TopicCategory = 'chat' | 'poem' | 'word'

export const CATEGORY_META: Record<TopicCategory, { label: string; emoji: string }> = {
  chat: { label: '聊天', emoji: '💬' },
  poem: { label: '古诗', emoji: '📜' },
  word: { label: '英语', emoji: '🔤' },
}

export const TOPIC_BY_CATEGORY: Record<TopicCategory, string[]> = {
  chat: CHAT_TOPICS,
  poem: POEM_TOPICS,
  word: WORD_TOPICS,
}

/**
 * 话题洗牌袋：保证在轮完当前分类所有话题前不会重复。
 * 内部 Fisher–Yates 洗牌后依次取出，取完重新洗牌。
 */
class TopicBag {
  private queue: number[]
  private topicCount: number
  private category: TopicCategory

  constructor(category: TopicCategory) {
    this.queue = []
    this.topicCount = 0
    this.category = category
    this.topicCount = TOPIC_BY_CATEGORY[category].length
    this.shuffle()
  }

  private shuffle() {
    this.queue = Array.from({ length: this.topicCount }, (_, i) => i)
    for (let i = this.queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const t = this.queue[i]
      this.queue[i] = this.queue[j]
      this.queue[j] = t
    }
  }

  /** 取出下一个不重复的索引 */
  next(): number {
    if (this.queue.length === 0) this.shuffle()
    return this.queue.pop()!
  }

  /** 获取当前分类 */
  getCategory(): TopicCategory {
    return this.category
  }
}

/** 各分类的洗牌袋单例 */
const bagMap = new Map<TopicCategory, TopicBag>()

export function getTopicBag(category: TopicCategory): TopicBag {
  let bag = bagMap.get(category)
  if (!bag) {
    bag = new TopicBag(category)
    bagMap.set(category, bag)
  }
  return bag
}

// 兼容旧代码：默认睡前聊天
export const topicBag = getTopicBag('chat')

// 随机选一个话题
export function pickTopic(category: TopicCategory = 'chat'): { index: number; text: string } {
  const topics = TOPIC_BY_CATEGORY[category]
  const index = Math.floor(Math.random() * topics.length)
  return { index, text: topics[index] }
}
