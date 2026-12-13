export function randomSource(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 0x100000000
  }
}

export interface Sign {
  title: string
  caption: string
  hue: number
  shop: number
  serif: boolean
}

// Index refers to the back-wall material in the nine-part shop atlas.
// Keep the same provenance across a shop's fascia, menu board and projecting sign.
type Entry = [string, string, number, number, boolean?]
const shinjuku: Entry[] = [
  ['夜 桜', 'SAKURA  •  SAKE HOUSE', 0xff467e, 0, true],
  ['星野製パン', 'HOSHINO  BAKERY', 0xffb959, 1, true],
  ['新宿ストア', 'SHINJUKU  STORE  24h', 0x1cdcca, 2],
  ['喫茶 白雨', 'HAKUU  COFFEE', 0x6be4ff, 3, true],
  ['月光', 'M O O N T I D E', 0xed89ff, 4, true],
  ['蒼文堂書店', 'SOBUNDO  BOOKS', 0x58a5ff, 5],
  ['新宿電機', 'ELECTRIC  AVENUE', 0x4784ff, 8],
  ['花の庭', 'HANA  FLORIST', 0xff78aa, 7, true],
  ['東 京 音 響', 'TOKYO  HI-FI', 0x769aff, 8],
  ['鮨 久遠', 'KUON  •  EDOMAE', 0xff7048, 0, true],
  ['パティスリー', 'R U B A N', 0xff5bb2, 1, true],
  ['南口市場', 'MINAMI  MARKET', 0x2dbdf3, 2],
  ['青空珈琲', 'AOZORA  COFFEE', 0x3ad5ff, 3, true],
  ['銀河百貨店', 'G I N G A', 0xe46aff, 4],
  ['京王古書店', 'RARE  BOOKS', 0xffbc66, 5, true],
  ['光彩堂', 'LIGHT  &  SOUND', 0xff3159, 8],
  ['春日生花店', 'KASUGA  FLOWERS', 0xff85cd, 7],
  ['映像館', 'MIRAI  VISION', 0x5b91ff, 8],
  ['天ノ川酒場', 'A M A N O G A W A', 0xff3746, 0],
  ['茶房あかり', 'TEA  ROOM', 0xff9a45, 3, true],
  ['歌舞伎町', 'KABUKICHO', 0x358dff, 8],
  ['新宿', 'S H I N J U K U', 0xff279f, 0],
  ['カラオケ', 'K A R A O K E', 0xfa4671, 3],
  ['東京劇場', 'TOKYO  THEATRE', 0x5edaff, 4],
]
const huangpu: Entry[] = [
  ['江海楼', 'JIANG HAI  •  DINING', 0xfab65b, 0, true],
  ['白玉西点', 'BAIYU  PATISSERIE', 0xf69c83, 1, true],
  ['浦江商社', 'PUJIANG  MART', 0x6edcf5, 2],
  ['石库门咖啡', 'LANE  COFFEE', 0xe2a15c, 3, true],
  ['海上风华', 'THE  ATELIER', 0xffc780, 4, true],
  ['江畔书局', 'RIVERBANK  BOOKS', 0xc9e8ff, 5, true],
  ['映像科技', 'OPTICAL  STUDIO', 0x67a7e9, 8],
  ['兰亭花房', 'ORCHID  FLORIST', 0xff98a7, 7, true],
  ['明珠百货', 'PEARL  DEPT.  STORE', 0xfcd58c, 4],
  ['梧桐里', 'WU  TONG  LANE', 0xf56f54, 0, true],
  ['华懋饭店', 'ART  DECO  HOTEL', 0xffbe77, 0, true],
  ['上海外滩', 'THE  BUND', 0xffb059, 3, true],
]
const atelier: Entry[] = [
  ['MARIUS', 'BRASSERIE     •     1928', 0xffc671, 0, true],
  ['Madeleine', 'B O U L A N G E R I E', 0xffd098, 1, true],
  ['LA HALLE', 'MARCHÉ  DE  LA  PLACE', 0x61afab, 2],
  ['CAFÉ NOIR', 'É T A B L I  E N  1 9 3 4', 0xd9caa4, 3, true],
  ['V I O N E', 'C O U T U R E', 0xffd486, 4, true],
  ['LIBRAIRIE', 'LA  LUNE  ET  LE  SOLEIL', 0xffb07d, 5, true],
  ['VOLT', 'M O T I O N    P I C T U R E S', 0x76abfc, 8],
  ['Pivoine', 'F L E U R I S T E', 0xffbfa2, 7, true],
  ['OPÉRA', 'LE  GRAND  THÉÂTRE', 0xffcc70, 0, true],
  ['DELACROIX', 'M A I S O N    D E    M O D E', 0xfeca91, 4, true],
  ['LUMEN', 'S O U N D   +   V I S I O N', 0x5dd5e8, 8],
  ['LEONARD', 'G R A N D   H Ô T E L', 0xffb987, 3, true],
]
const towers: Entry[] = [
  ['NORTHPOINT', 'F I N A N C I A L    C E N T R E', 0x9ecafd, 0],
  ['STUDIO NINE', 'A R C H I T E C T S', 0xe3ceac, 0],
  ['MONOLITH', 'U R B A N    F U T U R E S', 0x68ced3, 0],
  ['SILVER OAK', 'P R I V A T E    B A N K', 0xe5c691, 0, true],
  ['LUMEN', 'D I G I T A L   A R T S', 0x82d3fd, 0],
  ['R I V E R', 'T O W E R    0 1', 0xf0bd87, 0],
  ['HORIZON', 'P A R T N E R S', 0x7fa1e1, 0],
  ['ORBITAL', 'D E S I G N    S T U D I O', 0xffcd75, 0],
  ['LAKEVIEW', 'C O N F E R E N C E    C E N T E R', 0xe3ecfc, 0],
  ['NOVA', 'D A T A    S C I E N C E', 0x5ebbdb, 0],
  ['CIVIC', 'P L A Z A    W E S T', 0xeec46e, 0],
  ['VECTOR', 'T E C H N O L O G I E S', 0x82c8f1, 0],
]
const garages: Entry[] = [
  ['PIT  01', 'W R A P    &    D E T A I L', 0xff6346, 6],
  ['MOTORLAB', 'S E R V I C E     B A Y', 0xffc654, 6],
  ['AUTO WORKS', 'P E R F O R M A N C E', 0xf73734, 6],
  ['CANTEEN', 'T H E   G A R A G E   C A F É', 0xffa475, 3, true],
  ['GRID', 'R A C I N G  •  A P P A R E L', 0xb5d0ff, 4],
  ['VECTOR', 'T Y R E    C E N T R E', 0x6cade2, 6],
  ['東洋自動車', 'BODY  &  PAINT', 0xff4f42, 6],
  ['CIRCUIT', 'T O O L S    +    P A R T S', 0xfaa642, 6],
  ['DYNAMO', 'D I A G N O S T I C S', 0x6dd5ff, 8],
  ['STAGE  II', 'R A C I N G   E X H A U S T', 0xff6346, 6],
  ['CLUB  48', 'D R I V E R S   L O U N G E', 0xe3bb82, 0],
  ['PIT  02', 'S E R V I C E     B A Y', 0xff677a, 6],
]

export function getStyle(id: string, night: boolean) {
  const water = id === 'bund' || id === 'city',
    european = id === 'square',
    garage = id === 'shop',
    office = id === 'towers',
    garden = id === 'alley'
  const neon = !(water || european || garage || office || garden)
  const names = water
    ? huangpu
    : garage
      ? garages
      : office
        ? towers
        : european || garden
          ? atelier
          : shinjuku
  const signs = names.map(([title, caption, hue, shop, serif]) => ({
    title,
    caption,
    hue,
    shop,
    serif: !!serif,
  }))
  return { id, night, water, european, garage, office, garden, neon, signs }
}
export type DistrictStyle = ReturnType<typeof getStyle>
