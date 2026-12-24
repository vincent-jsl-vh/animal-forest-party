# Animal Forest Party

4 岁英语启蒙闯关小游戏。纯 HTML / CSS / JS，不用安装和构建。

## 怎么玩

用 Edge 双击打开 `index.html`。Edge 自带自然的英文语音（需要联网）；Chrome 用 Google 英文语音。
没有英文语音时，右上角小锁会出现红点，家长后台里有安装说明。

在平板上玩需要放到 HTTPS 网址上，否则浏览器不给麦克风，开口环节会自动改成「拍一拍跟着说」。

## 关卡

四张地图，20 座岛，四个派对，101 个单词，26 个字母。玩完派对树屋，小船带宝宝去第二张地图；玩完雪花小山，热气球带宝宝飞上第三张；玩完魔法天空，小火车带宝宝去第四张。

| 岛 | 单词 | 玩法 |
| --- | --- | --- |
| 躲猫猫草地 | bear cat dog rabbit duck | 听词找动物 |
| 水果野餐河 | apple banana orange grape strawberry | 听词喂水果 |
| 彩虹搭桥谷 | red blue yellow green purple、one 到 five | 听词铺桥，数字石头上的花由宝宝一朵一朵点着数 |
| 魔法树洞宝箱 | 从学过的词里挑 5 个 | 开口跟读 |
| 森林派对树屋 | 学过的词 | 自由布置 |
| 开心农场 | pig cow sheep horse hen | 听词找动物，搓掉泥巴 |
| 咯咯笑山坡 | eyes ears nose mouth hands | 摸大熊，再摸自己 |
| 嘀嘀小镇 | car bus train boat plane | 找对车船，数 1-2-3 出发 |
| 蹦蹦跳沙滩 | jump run dance sleep eat | 看动作听词，站起来一起做 |
| 雪花小山 | hat coat scarf shoes bag | 给小熊一件件穿戴 |
| 阳光动物园 | lion monkey elephant panda zebra | 找到动物，给它拍照 |
| 香香厨房 | egg milk bread cake ice cream | 小熊点菜，摆满桌子一起吃 |
| 玩具小屋 | ball doll robot kite yo-yo | 把玩具收进箱子 |
| 温暖小家 | mom dad baby grandma grandpa | 在窗户里找家人，说 I love you |
| 魔法天空 | sun moon star cloud rain | 摘下什么，天气就变成什么 |
| 拔萝卜菜园 | carrot tomato corn potato pumpkin | 找到蔬菜，连拔三下 |
| 海底世界 | whale turtle crab octopus dolphin | 小熊开潜水艇去找海洋动物 |
| 图形城堡 | circle square triangle heart diamond | 把图形拼上城堡，点亮窗户 |
| 抱抱小屋 | happy sad angry sleepy scared | 看表情找心情，小熊去抱一抱 |
| 晚安小屋 | bed chair table cup book | 用手电筒在黑房间里找东西 |

### 开口说

除了树洞和派对，每座岛答对后隔一题会请宝宝说一次，一座岛约 3 次：小熊把手放到耳边说 "Your turn! Say: duck!"。

- 出声就算成功，不判断发音；几秒没出声，小熊带着说一遍，然后继续。
- 点单词图片或右上角喇叭，可以再听一遍。
- 第一次要用麦克风时，请宝宝先点话筒，浏览器再弹出询问。不允许或没人理会，就改成「拍一拍跟着说」，这次打开游戏不再问。
- 这里只在设备上量声音大小，不录音、不上传。语音识别只在魔法树洞里用。
- 家长后台可以把麦克风关掉。

### 派对

每张地图有一个派对，玩完那张地图的五座岛就解锁（第一张地图的派对就是第五座岛）。

| 地图 | 派对 | 玩法 |
| --- | --- | --- |
| 第一张 | 森林树屋派对 | 自由布置，一起跳舞 |
| 第二张 | 沙滩生日派对 | 数 1 到 5 点蜡烛，唱生日歌，吹蜡烛 |
| 第三张 | 云朵音乐会 | 听词请动物上台，组成乐队，点谁谁演奏 |
| 第四张 | 星空睡衣派对 | 听颜色点灯笼，放烟花，和大家说 Good night |

学过的贴纸都能带进派对摆，四个派对的布置分开保存。
吹蜡烛可以用手点或划。如果之前允许过麦克风，也可以真的吹；派对自己不会弹出麦克风请求。

### 字母泡泡

前三张地图的小路上有 12 组泡泡，每组 2 到 3 个字母。每组分三步：用手指描字母、戳破听到的字母、找出这个字母开头的单词。
泡泡不会挡住下一座岛，想跳过可以直接点岛。26 个字母都学完，会有一次字母大游行。

每个字母配一个单词，大多来自各座岛，另有 6 个只在这里出现：fish queen umbrella van watermelon box（X 说的是 "X is in box"）。

## 家长后台

长按右上角小锁 3 秒，或点一下做算术题。首页和地图上都有。

## 代码

| 文件 | 内容 |
| --- | --- |
| `js/data.js` | 单词、关卡、字母分组、跟读容错词 |
| `js/letters.js` | 26 个字母的笔画，描字母和画字母都用它 |
| `js/store.js` | 本机存档 |
| `js/audio.js`、`js/mic.js` | 语音朗读、合成音效、听宝宝说话 |
| `js/art.js` | 把水粉图片摆上屏幕，叠加会动的表情和灯光 |
| `img/` | 水粉画面，由 `tools/` 生成，不要手改 |
| `js/core.js` | 场景、答题、小手示范、护眼休息 |
| `js/speak.js` | 各座岛共用的开口环节 |
| `js/scenes-map.js` | 首页和四张地图 |
| `js/letter-stops.js` | 字母泡泡 |
| `js/island-*.js`、`js/parent.js` | 各座岛、家长后台 |
| `js/party.js` | 派对树屋，以及四个派对共用的布置功能 |
| `js/party-birthday.js`、`js/party-concert.js`、`js/party-pajama.js` | 三个新派对 |

## 改画面

画面源文件是 `tools/gouache.js`（第一张地图）、`tools/gouache-sea.js`（第二张地图）、`tools/gouache-high.js`（第三张地图和字母）、`tools/gouache-valley.js`（第四张地图）和 `tools/gouache-party.js`（三个新派对）。改完后重新生成图片（需要 Python 和 Chrome 或 Edge）：

```
python tools/bake.py            # 全部
python tools/bake.py bear-*,sun # 只生成这几张
```
