// 物品目录入口：导入即完成注册
import { registerItems } from './catalog';
import { flowers } from './flowers';
import { plants } from './plants';
import { trees } from './trees';
import { paths } from './paths';
import { buildings } from './buildings';
import { waters } from './waters';
import { furniture } from './furniture';
import { decor } from './decor';
import { nature } from './nature';
import { habitats } from './habitats';
import { rare } from './rare';
import { functionalBuildings } from './functional';

registerItems([
  ...flowers, ...plants, ...trees, ...paths, ...buildings, ...waters,
  ...furniture, ...decor, ...nature, ...habitats, ...rare, ...functionalBuildings,
]);
