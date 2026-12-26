# 拾光屿 · 3D 美术规范（物品建模）

本项目所有 3D 模型都是**程序化建模**：用 `src/gfx/geo.ts` 里的圆润基本体拼装，不使用任何外部模型/贴图文件。
本文档是所有建模工作的唯一规范。动手前请完整阅读，并先看一遍现有示范物品的代码与渲染图。

## 1. 风格目标

参考《集合啦！动物森友会》的氛围：**温馨、治愈、可爱、自然**。具体要求：

- **圆润柔和**：所有硬边都要倒角。优先用圆角盒 `box`、球 `sph`、胶囊 `cap`、带倒角的旋转体 `rcyl/lathe`、弯管 `capsuleTube`。
- **哑光、柔软**：主材质是无高光的哑光材质（像黏土/软胶），不要做金属反光感。体积感来自三处：纵向渐变（`top`）、底部压暗（`ao`）、柔和投影。
- **色彩**：只用 `src/gfx/palette.ts` 的 `C` 调色板（需要变体用 `shade(C.xxx, ±amt)`）。每个物体 2~3 个明度层次：主体色 + 顶部提亮 + 底部/缝隙压暗。
- **有生活气息的细节**：门把手、窗台花箱、木纹缝、砖缝、绳结、苔藓……每个物品都要有让人一眼认出的特征和至少 2 处小细节。
- **辨识度来自造型，不是换色**：同类物品必须在轮廓/结构/比例上明显不同。

**必须避免**：粗糙的低多边形棱角、裸露的方块/圆柱直接堆叠、过薄的纸片（厚度至少 0.02）、纯色大平面、过饱和刺眼色、比例失真（椅子比房子高）。

## 2. 坐标与尺寸约定

- Y 轴向上，地面 y=0；**模型正面朝 +Z**；1 格 = 1 个单位；模型以原点为中心站在自己的占地上。
- 占地 `size: [w, d]`：模型在 X 方向不得超出 ±w/2、在 Z 方向不得超出 ±d/2（树冠、屋檐允许外探 ≤0.15）。模型底部必须落在 y=0（桥梁的桥墩可以伸到水面以下）。
- 常见尺度参考（动物约 0.5~0.8 高）：

| 物体 | 尺寸 |
|---|---|
| 花卉/绿植 | 高 0.25~0.8，冠幅 ≤ 0.8 |
| 树 | 高 2.4~3.6，树干粗 0.2~0.3 |
| 房屋 | 墙高 1.2~1.6，屋顶再高 0.8~1.2；门高约 0.95、宽 0.55；窗约 0.5×0.5 |
| 家具 | 椅面高 0.42；桌面高 0.7；长椅宽 1.6 |
| 篱笆 | 高 0.5 |
| 路灯 | 高 1.8~2.2 |

- 道路类（`place: 'ground'`）是贴地层：高度 ≤ 0.07，**必须能与上下左右相邻的同类格子无缝平铺**（铺满整格，四边不要留白）。
- 桥梁（`place: 'water'`）：桥身沿 X 轴，长度 = size[0]，宽度方向 = size[1]；两端桥面落在 y≈0.06 与陆地衔接，桥墩伸到 y=-0.7。

## 3. Kit API 速查（详见 src/gfx/geo.ts）

```ts
import { Kit, box, sph, cyl, cone, cap, tor, lathe, rcyl, disc, tube, capsuleTube, lump, cluster, petal,
         extrude, rrectPts, ngonPts, starPts, archPts, roundPolyPts, type V3 } from '../gfx/geo';
import { C, shade } from '../gfx/palette';

k.add(geo, color, xf?, opts?)   // 添加一个零件（核心方法）
k.group(xf, () => { ... })      // 把若干零件整体平移/旋转/缩放/镜像（可嵌套）
k.radial(n, (i, angle) => { })  // 绕 Y 轴均匀排列 n 份
k.box(w,h,d,color,xf?,opts?,r?)  k.sph(r,color,xf?,opts?)  k.cyl(rt,rb,h,color,xf?,opts?)
k.rcyl(rt,rb,h,color,xf?,opts?,bevel?)  k.cone(r,h,color,xf?,opts?)  k.cap(r,len,color,xf?,opts?)
k.tor(R,r,color,xf?,opts?)  k.lump(r,seed,color,xf?,opts?,amp?,freq?)
k.rnd()                         // 0~1 的确定性随机数（同一物品每次构建结果一致）
```

**变换 `Xf`**：`{ p: [x,y,z], r: [rx,ry,rz], s: 数字或[x,y,z], b: true, mirror: true }`
- `p` 位置（中心点）；**`b: true` 表示“底部对齐”**，即零件最低点落在 p.y（摆放落地物时几乎总是用它）。
- `r` 欧拉角（弧度），生效顺序 Z → X → Y（先滚转、再俯仰、最后偏航）。想让“朝 +Z 的东西”抬起来，rx 取负值。
- `s` 缩放；`mirror: true` 额外生成一个 x → -x 的镜像副本（做对称的耳朵、扶手、栏杆很方便）。

**选项 `AddOpts`**：`{ top, ao, glow, flat, jit }`
- `top` 顶部颜色 → 与底色形成纵向渐变（例：树冠 `{ top: C.leafLight }`）。
- `ao` 0~1 底部压暗（落地物、树干、墙体建议 0.2~0.3）。
- `glow` 发光通道：`true` = 灯罩/灯芯（夜晚提亮），`'glass'` = 窗玻璃（白天淡蓝、夜晚暖光）。灯类物品必须有发光部件。
- `flat` 平面着色（水晶、冰等需要硬朗棱角的物体）。
- `jit` 每个零件随机明度抖动（瓦片、木板、石块用 0.08~0.12，避免大色块呆板）。

**基本体要点**
- `box` 圆角盒，中心在原点；`sph` 球；`cyl/cone/cap` 中心在原点（配合 `b: true` 落地）。
- `rcyl(rt, rb, h, bevel)`、`disc(r, h, bevel)` **底部在 y=0**（花盆、木桩、柱础）。
- `lathe(pts, seg, smooth?)` 旋转体，轮廓 `[半径, 高度]` **必须自下而上**排列；`smooth`>0 用样条把轮廓变圆润（花瓶、陶罐）。
- `capsuleTube(pts, r)` 沿样条的圆头弯管（茎、栏杆、提手、藤蔓）。
- `lump(r, seed, amp, freq)` 起伏的团块（岩石、灌木、雪堆）；`cluster(lobes)` 多个球合并的团簇（树冠）。
- `petal(len, wid, thick)` 从原点沿 +Z 伸出的扁椭球（花瓣、叶片）。
- `extrude(pts, depth, bevel)` 把 XY 平面轮廓挤出成带倒角的厚片（屋顶山墙、招牌、门）。
- 轮廓点工具：`rrectPts` 圆角矩形、`ngonPts` 正多边形、`starPts` 星形、`archPts` 拱形、`roundPolyPts` 圆角多边形。

**共享子部件 `src/items/parts.ts`**（直接复用，不要重复造）：`stem` 茎、`leaf` 叶、`flowerHead` 花头、`grassTuft` 草丛、`pot` 陶盆、`trunk` 树干、`crown` 树冠、`fence` 篱笆、`windowUnit` 窗、`doorUnit` 拱门、`gableRoof` 人字屋顶。

## 4. 复杂度预算

一个物品合并后只占 1~2 次绘制调用，但顶点数要控制（会实时渲染上百个）：

- 1×1 小物：≤ 6,000 顶点；2×2 中型（树、桌、亭）：≤ 12,000；大型建筑：≤ 28,000。
- 做法：球用默认细分即可；小零件（花心、浆果、铆钉）用 `sph(r, 8, 6)`；叶子/花瓣直接用 `petal`；不要给看不见的底面加细节。

## 5. 自检流程（必做）

开发服务器已在 http://localhost:5173 运行（若不可达，在项目根目录执行 `npm run dev` 后台启动）。

```powershell
# 渲染某个分类的联系表（每张卡片：缩略图 + 名称 + id + 占地 + 顶点数）
node tools/shot.mjs --url "http://localhost:5173/preview.html?cat=flower&cols=8" --out shots/<你的前缀>_flower.png --w 1600 --h 1000 --ready --wait 300
# 加 &plate=1 会显示占地底板，用来检查模型是否超出占地
node tools/shot.mjs --url "http://localhost:5173/preview.html?cat=flower&cols=8&plate=1" --out shots/<你的前缀>_flower_plate.png --w 1600 --h 1000 --ready --wait 300
# 类型检查
npx tsc --noEmit
```

然后用 read 工具**打开截图亲眼查看**，逐个对照本规范：是否圆润、是否有细节、是否超出占地、是否一眼可辨。发现问题就改代码、重新截图，直到满意。至少完整走两轮“看图 → 修改”。
预览页也支持 `?ids=a,b,c` 只看指定物品。卡片出现红框 = 该物品构建报错，去看控制台输出（shot.mjs 会打印 `[error]` / `[pageerror]`）。

## 6. 物品清单

通用字段：`id`、`name`、`cat`、`desc`（一句话，带生活气息，≤ 24 字）、`size`、`price`、`rarity`、`level`、可选 `island`（专属岛）、`source`（非商店获取途径）、`place`。
下表未注明的：`rarity: 1`、`source: 'shop'`、`place: 'land'`、无 `island`。价格写法 `金币/木材/石材`（如 80/4 表示 `{ coin: 80, wood: 4 }`；没有的资源不写）。**`level` 与 `price` 按表填写，`desc` 自己写。**

### flowers.ts（18 件，1×1）已有：flower_tulip、flower_daisy、flower_lavender

| id | 名称 | 稀有 | 价格 | 等级 | 备注 |
|---|---|---|---|---|---|
| flower_sunflower | 向日葵 | 1 | 35 | 1 | 高约 0.7，大花盘 |
| flower_poppy | 虞美人 | 1 | 30 | 1 | 细茎、四瓣 |
| flower_marigold | 万寿菊 | 1 | 30 | 1 | 橙色球状花 |
| flower_rose | 玫瑰丛 | 1 | 50 | 2 | 灌木状、多朵红玫瑰 |
| flower_bluebell | 风铃草 | 1 | 40 | 3 | 弯茎垂着小铃铛 |
| flower_hydrangea | 绣球花 | 2 | 70 | 4 | 蓝紫大花球 |
| flower_lily | 百合 | 2 | 70 | 5 | 喇叭状花 |
| flower_peony | 牡丹 | 2 | 90 | 6 | 层叠大花 |
| flower_dahlia | 大丽花 | 2 | 85 | 6 | 多层尖瓣 |
| flower_chrysanthemum | 菊花 | 2 | 70 | 4 | island: maple |
| flower_snowdrop | 雪滴花 | 2 | 70 | 4 | island: frost |
| flower_orchid | 兰花 | 3 | — | — | source: greenhouse |
| flower_moonlight | 月光花 | 3 | — | — | source: focus；花心与花瓣发光 |
| flower_iceflower | 冰晶花 | 3 | — | — | source: expedition；island: frost；flat 冰晶花瓣 + glow |
| flower_rainbow | 彩虹花 | 4 | — | — | source: greenhouse；花瓣呈彩虹渐变 |

### plants.ts（12 件，1×1）已有：plant_fern、plant_cactus

| id | 名称 | 稀有 | 价格 | 等级 | 备注 |
|---|---|---|---|---|---|
| plant_bush | 圆灌木 | 1 | 30 | 1 | 可多个连排成绿篱 |
| plant_hedge | 树篱 | 1 | 25 | 1 | 修剪整齐的长方体灌木，四面可无缝相连 |
| plant_flowerpot | 陶盆三色花 | 1 | 40 | 1 | 陶盆里三种颜色的小花 |
| plant_reed | 芦苇丛 | 1 | 30 | 2 | 高而细的草穗 |
| plant_bamboo | 竹丛 | 1 | 45 | 3 | 3~5 根竹竿带竹节和叶 |
| plant_potted_palm | 盆栽棕榈 | 2 | 80 | 4 | 陶盆 + 放射状叶片 |
| plant_monstera | 龟背竹 | 2 | 85 | 5 | 大而圆的裂叶 |
| plant_mushrooms | 蘑菇丛 | 2 | 60 | 3 | island: maple |
| plant_pumpkin | 南瓜藤 | 2 | 65 | 4 | island: maple；叶藤 + 2~3 个南瓜 |
| plant_snowpine | 雪松盆景 | 2 | 80 | 4 | island: frost |

### trees.ts（15 件）已有：tree_round、tree_pine

| id | 名称 | 尺寸 | 稀有 | 价格 | 等级 | 备注 |
|---|---|---|---|---|---|---|
| tree_dead | 枯树 | 1×1 | 1 | 60/4 | 2 | 光秃秃的枝桠，造型可爱不恐怖 |
| tree_oak | 橡树 | 2×2 | 1 | 140/8 | 3 | 高约 3.4，宽大的树冠 |
| tree_birch | 白桦 | 2×2 | 1 | 120/6 | 3 | 白色树干带深色斑纹 |
| tree_apple | 苹果树 | 2×2 | 2 | 160/8 | 4 | 挂满红苹果 |
| tree_palm | 椰子树 | 2×2 | 2 | 150/6 | 4 | place: beach；弯曲树干 + 椰子 |
| tree_bamboo_grove | 竹林 | 2×2 | 2 | 160/10 | 5 | 多根高竹 |
| tree_peach | 桃树 | 2×2 | 2 | 170/8 | 6 | 粉花 + 桃子 |
| tree_willow | 垂柳 | 2×2 | 2 | 180/10 | 6 | 下垂的枝条 |
| tree_sakura | 樱花树 | 2×2 | 2 | 200/10 | 7 | 粉色树冠 + 飘落的花瓣感 |
| tree_maple | 枫树 | 2×2 | 2 | 180/10 | 4 | island: maple；红橙 |
| tree_ginkgo | 银杏 | 2×2 | 2 | 190/10 | 5 | island: maple；金黄 |
| tree_cedar | 雪松 | 2×2 | 2 | 180/10 | 4 | island: frost；积雪的层叠树冠 |
| tree_ice | 冰晶树 | 2×2 | 3 | — | — | source: expedition；island: frost；flat + glow |

### nature.ts（12 件）已有：nature_rock、nature_stump

| id | 名称 | 尺寸 | 稀有 | 价格 | 等级 | 备注 |
|---|---|---|---|---|---|---|
| nature_log | 倒木 | 2×1 | 1 | 35/4 | 2 | 横卧的原木，带树皮纹与苔藓 |
| nature_boulder | 巨石 | 2×2 | 1 | 60/8 | 2 | 圆钝的大石头组合 |
| nature_hill | 小土丘 | 2×2 | 1 | 45/4 | 3 | 平缓的草坡，上面点缀花草 |
| nature_cliff | 岩壁 | 2×2 | 2 | 120/16 | 5 | 高约 1.6 的层叠岩块，顶部有草 |
| nature_autumn_leaves | 落叶堆 | 1×1 | 1 | 20 | 2 | island: maple |
| nature_mushroom_big | 巨型蘑菇 | 2×2 | 2 | 110/6 | 5 | island: maple；斑点会发光 |
| nature_snowpile | 雪堆 | 1×1 | 1 | 20 | 2 | island: frost |
| nature_ice_spire | 冰柱 | 2×2 | 2 | 130/12 | 5 | island: frost；flat |
| nature_crystal | 水晶簇 | 1×1 | 3 | — | — | source: expedition；flat + glow |
| nature_star_rock | 星陨石 | 1×1 | 3 | — | — | source: achievement；带星星与 glow |

### paths.ts（14 件，全部 place: 'ground'）已有：path_stone、path_plank

| id | 名称 | 尺寸 | 稀有 | 价格 | 等级 | 备注 |
|---|---|---|---|---|---|---|
| path_grass | 草径 | 1×1 | 1 | 6 | 1 | 修剪过的浅色草地 |
| path_sand | 沙地 | 1×1 | 1 | 8 | 1 | 细沙，带一点波纹 |
| path_brick | 红砖路 | 1×1 | 1 | 14/1 | 2 | 错缝砌砖 |
| path_cobble | 鹅卵石路 | 1×1 | 1 | 14/1 | 2 | 圆润的卵石紧密铺满 |
| path_log | 圆木桩路 | 1×1 | 1 | 14/1 | 3 | 一排圆木截面 |
| path_flower | 花径 | 1×1 | 2 | 20 | 3 | 石板间开着小花 |
| path_plaza | 广场砖 | 2×2 | 2 | 60/6 | 5 | 圆形拼花的广场地砖 |
| path_moss | 苔藓石径 | 1×1 | 2 | 16/1 | 3 | island: maple |
| path_leaf | 落叶小径 | 1×1 | 2 | 16 | 3 | island: maple；土路上铺着落叶 |
| path_snow | 雪地小径 | 1×1 | 1 | 10 | 2 | island: frost |
| path_ice | 冰面 | 1×1 | 2 | 20 | 4 | island: frost；带冰裂纹 |
| path_star | 星辉地砖 | 1×1 | 3 | — | — | source: achievement；嵌着发光星星 |

### waters.ts（14 件）已有：bridge_wood

| id | 名称 | 尺寸 | 稀有 | 价格 | 等级 | 备注 |
|---|---|---|---|---|---|---|
| bridge_long | 长木桥 | 5×1 | 2 | 380/50 | 5 | place: water；平直的长桥 |
| bridge_stone | 石拱桥 | 3×2 | 2 | 420/60 | 6 | place: water；拱形石桥带栏杆 |
| bridge_red | 红栏桥 | 3×1 | 3 | 480/50 | 7 | place: water；island: maple；朱红栏杆 |
| bridge_ice | 冰桥 | 3×1 | 3 | 460/40 | 6 | place: water；island: frost；flat |
| water_pond | 小池塘 | 2×2 | 1 | 120/10 | 2 | place: ground；石头围边、荷叶、小鱼 |
| water_well | 水井 | 1×1 | 1 | 180/24 | 3 | 带顶棚和辘轳 |
| water_streetlamp | 路灯 | 1×1 | 1 | 160/8 | 3 | 铁艺灯柱，灯罩 glow |
| water_dock | 码头 | 2×2 | 2 | 300/40 | 5 | place: beach；木栈桥伸向水里 |
| water_fountain | 喷泉 | 2×2 | 2 | 450/50 | 6 | 多层石盆 + 水柱 |
| water_wheel | 水车 | 2×2 | 2 | 380/50 | 6 | island: maple |
| water_onsen | 温泉池 | 3×3 | 3 | 620/70 | 8 | island: maple；石头围池、泉水、蒸汽团 |
| water_icepond | 冰池 | 2×2 | 2 | 160/10 | 4 | place: ground；island: frost |
| water_waterfall | 叠石瀑布 | 2×2 | 3 | 520/60 | 9 | 岩石间落下的小瀑布 |

### furniture.ts（13 件）已有：furn_bench

| id | 名称 | 尺寸 | 稀有 | 价格 | 等级 | 备注 |
|---|---|---|---|---|---|---|
| furn_chair | 木椅 | 1×1 | 1 | 60/6 | 1 | |
| furn_firewood | 柴堆 | 1×1 | 1 | 40/6 | 1 | 码好的原木 + 小斧头 |
| furn_campfire | 篝火 | 1×1 | 1 | 100/10 | 2 | 石头围火，火焰 glow |
| furn_lounger | 沙滩躺椅 | 2×1 | 1 | 140/12 | 3 | place: beach；条纹布 |
| furn_parasol | 遮阳伞 | 2×2 | 1 | 120/6 | 3 | place: beach；条纹伞面 + 小桌 |
| furn_picnic | 野餐桌 | 2×2 | 2 | 260/26 | 3 | 连体长凳的野餐桌，桌上摆着食物 |
| furn_swing | 秋千 | 2×2 | 2 | 300/30 | 4 | 木架 + 绳索 + 座板 |
| furn_hammock | 吊床 | 2×1 | 2 | 240/20 | 5 | 两棵树桩间的布吊床 |
| furn_tea_table | 下午茶桌 | 2×2 | 2 | 320/24 | 5 | 圆桌 + 两把椅子 + 茶具蛋糕 |
| furn_bookshelf | 漂流书架 | 2×1 | 2 | 260/30 | 6 | 户外小书架，摆满彩色书 |
| furn_tea_low | 矮茶桌 | 2×1 | 2 | 200/18 | 4 | island: maple；矮桌 + 坐垫 + 茶壶 |
| furn_sled | 雪橇 | 2×1 | 2 | 200/20 | 4 | island: frost |

### buildings.ts（12 件）已有：house_cabin

| id | 名称 | 尺寸 | 稀有 | 价格 | 等级 | 备注 |
|---|---|---|---|---|---|---|
| house_tent | 露营帐篷 | 2×2 | 1 | 220/20 | 2 | 三角帐篷 + 篝火余烬 + 小旗 |
| house_gazebo | 凉亭 | 2×2 | 2 | 380/50 | 4 | 六角攒尖顶凉亭，带美人靠 |
| house_cottage | 花园小屋 | 3×3 | 2 | 700/40/40 | 3 | 石墙 + 茅草屋顶 + 烟囱 + 小花园 |
| house_townhouse | 联排小屋 | 3×3 | 2 | 820/50/50 | 5 | 两层，阳台，信箱 |
| house_beach_hut | 海边小屋 | 3×3 | 2 | 760/60 | 5 | place: beach；高脚木屋，条纹遮阳篷 |
| house_windmill | 风车 | 3×3 | 2 | 900/60/60 | 6 | island: maple；四片风叶 |
| house_barn | 谷仓 | 3×3 | 2 | 860/70/40 | 6 | island: maple；红色谷仓，干草卷 |
| house_teahouse | 茶室 | 3×3 | 3 | 1100/80/60 | 8 | island: maple；木格窗、瓦顶、灯笼 |
| house_mushroom | 蘑菇屋 | 2×2 | 3 | 980/60 | 8 | island: maple；圆圆的蘑菇造型小屋 |
| house_lighthouse | 灯塔 | 2×2 | 3 | 1200/30/90 | 10 | 红白条纹，灯室 glow |
| house_igloo | 冰屋 | 3×3 | 2 | 800/20/80 | 5 | island: frost；圆顶冰屋 + 冰窗 |

### decor.ts（17 件）已有：decor_lantern、decor_mailbox

| id | 名称 | 尺寸 | 稀有 | 价格 | 等级 | 备注 |
|---|---|---|---|---|---|---|
| decor_fence | 白篱笆 | 1×1 | 1 | 20/2 | 1 | 沿 X 方向的一段，两端可与相邻格相连 |
| decor_signpost | 木路牌 | 1×1 | 1 | 50/4 | 1 | 指向不同方向的两块木牌 |
| decor_gnome | 花园小矮人 | 1×1 | 1 | 90 | 2 | 尖帽红帽的小矮人 |
| decor_sandcastle | 沙堡 | 1×1 | 1 | 50 | 2 | place: beach；带小旗 |
| decor_wheelbarrow | 独轮车 | 1×1 | 2 | 150/12 | 3 | 车里装着花或土 |
| decor_surfboard | 冲浪板 | 1×1 | 2 | 140 | 4 | place: beach；斜插在沙里，彩色条纹 |
| decor_arch | 花拱门 | 2×1 | 2 | 280/30 | 4 | 爬满花藤的拱门，可从中间穿过 |
| decor_trellis | 花架 | 2×1 | 2 | 220/26 | 4 | 木格花架 + 藤蔓 |
| decor_telescope | 望远镜 | 1×1 | 2 | 260/10 | 6 | 三脚架 + 黄铜镜筒 |
| decor_bamboo_fence | 竹篱笆 | 1×1 | 1 | 22/2 | 2 | island: maple；沿 X |
| decor_paper_lantern | 纸灯笼 | 1×1 | 2 | 120/6 | 4 | island: maple；glow |
| decor_scarecrow | 稻草人 | 1×1 | 2 | 130/10 | 4 | island: maple |
| decor_snowman | 雪人 | 1×1 | 2 | 90 | 3 | island: frost；戴帽子围巾 |
| decor_ice_fence | 冰栏杆 | 1×1 | 2 | 26/2 | 3 | island: frost；沿 X |
| decor_ice_sculpture | 冰雕 | 2×2 | 3 | 380/20 | 8 | island: frost；flat；天鹅或星形 |

### habitats.ts（14 件）已有：hab_birdhouse

每个栖息地会吸引一种小动物来安家，造型要让人看得出是谁的家，尺寸要适合约 0.5~0.8 高的动物。

| id | 名称 | 尺寸 | 稀有 | 价格 | 等级 | 备注 |
|---|---|---|---|---|---|---|
| hab_bunny_hutch | 兔子窝 | 1×1 | 1 | 150/14 | 2 | 木屋 + 胡萝卜 |
| hab_doghouse | 狗屋 | 1×1 | 2 | 200/18 | 3 | 红顶狗屋 + 骨头牌 |
| hab_cat_basket | 猫窝 | 1×1 | 2 | 180/12 | 4 | 藤编圆篮 + 软垫 + 小鱼挂件 |
| hab_butterfly_garden | 蝴蝶花园 | 2×2 | 2 | 200/10 | 4 | 花丛 + 喂蝶的糖水碟 |
| hab_duck_pond | 鸭子小池 | 2×2 | 2 | 220/10 | 5 | 小水池 + 草窝 |
| hab_hive | 蜂箱 | 1×1 | 2 | 240/16 | 6 | 叠放的木蜂箱 + 小花 |
| hab_fox_den | 狐狸洞 | 2×2 | 2 | 260/20 | 5 | island: maple；树根下的洞穴 |
| hab_squirrel_tree | 松鼠树洞 | 1×1 | 2 | 240/20 | 6 | island: maple；粗树干上的树洞 + 橡果 |
| hab_owl_perch | 猫头鹰栖木 | 1×1 | 3 | 320/24 | 8 | island: maple；高栖木 + 小屋 |
| hab_firefly_lamp | 萤火虫灯 | 1×1 | 3 | 300/10 | 7 | island: maple；玻璃灯罩 glow |
| hab_penguin_nest | 企鹅冰巢 | 2×2 | 2 | 260/20 | 5 | island: frost；冰块围成的巢 |
| hab_seal_rock | 海豹礁石 | 2×2 | 2 | 260/24 | 6 | island: frost；平坦礁石 + 雪 |
| hab_reindeer_bell | 驯鹿铃铛桩 | 1×1 | 3 | 340/20 | 8 | island: frost；挂铃铛的木桩 + 干草 |

### rare.ts（10 件）已有：rare_goldtree

稀有物品不受 `level` 限制（不写 level），用 `source` 标注获取途径；造型要足够华丽，善用发光通道与金色。

| id | 名称 | 尺寸 | 稀有 | source | 备注 |
|---|---|---|---|---|---|
| rare_moon_statue | 月亮雕像 | 1×1 | 3 | achievement | 弯月石雕，底座嵌星 |
| rare_time_capsule | 时光胶囊 | 1×1 | 3 | event | 圆润的胶囊舱，glow 舷窗 |
| rare_magic_tree | 魔法树 | 2×2 | 3 | focus | 紫粉树冠 + 发光果实 |
| rare_torii | 朱红鸟居 | 2×1 | 3 | expedition；island: maple | 经典鸟居造型 |
| rare_crystal_tree | 水晶树 | 2×2 | 3 | expedition；island: frost | flat 晶体叶片 + glow |
| rare_aurora_lamp | 极光灯 | 2×2 | 3 | expedition；island: frost | 冰座上的极光光柱，glow |
| rare_rainbow_arch | 彩虹拱门 | 3×2 | 4 | achievement | 七色圆管拱门，两端云朵 |
| rare_star_fountain | 星光喷泉 | 3×3 | 4 | achievement | 星星造型的喷泉，glow |
| rare_hotair | 热气球 | 2×2 | 4 | event | 悬在空中的彩色热气球（底部离地约 0.6，带吊篮） |
