import { t } from '../i18n';
/*
 * つながりのサンプル写真（バックエンドがないので、ほかの人の投稿の代わり）。
 * 写真は Wikimedia Commons の自由ライセンス（CC0／パブリックドメイン／CC BY）。CC BY はクレジット表示が必要
 * （マイページ →「このアプリについて」に出す）。public/samples/photos/<slug>.jpg（長辺 1000px 前後に縮小）。
 *  kind：view＝ほかの人の見え方をそのまま見る／ask＝先に描く、それから見る／odai＝A お題の写真（config/challenges.ts。ふつうの並びには出さない）
 *  ask は「ごく一部だけ」（仕様 2）。いまは rings と stump の 2 枚
 * 見え方（なぞった線）は sampleTraces.json。開発版の「サンプルを描く」で描いて書き出したものを入れる。
 */
export type PhotoKind = 'view' | 'ask' | 'odai';
export type Credit = { title: string; author: string; license: string; url: string };
export type SamplePhoto = { slug: string; kind: PhotoKind; aspect: number; what: string; odaiTitle?: string; credit: Credit };

export const SAMPLE_PHOTOS: SamplePhoto[] = [
  { slug: 'kobu', kind: 'odai', aspect: 1.3333, what: t('木のこぶ'),
    credit: { title: "Froschmaulähnliche Holzüberwallung.jpg", author: "Rhetos", license: 'CC0', url: "https://commons.wikimedia.org/wiki/File:Froschmaul%C3%A4hnliche_Holz%C3%BCberwallung.jpg" } },
  { slug: 'hanger', kind: 'view', aspect: 1.3333, what: t('かべのフック'),
    credit: { title: "Coathangers upside down.JPG", author: "HTO", license: 'CC0', url: "https://commons.wikimedia.org/wiki/File:Coathangers_upside_down.JPG" } },
  { slug: 'egg', kind: 'view', aspect: 1.3333, what: t('目玉焼き'),
    credit: { title: "1Volskeoko.jpg", author: "Safranek-interia.eu", license: 'CC0', url: "https://commons.wikimedia.org/wiki/File:1Volskeoko.jpg" } },
  { slug: 'cirrus', kind: 'view', aspect: 1.3333, what: t('すじ雲'),
    credit: { title: "Quill-shaped cirrus cloud.jpg", author: "W.carter", license: 'CC0', url: "https://commons.wikimedia.org/wiki/File:Quill-shaped_cirrus_cloud.jpg" } },
  { slug: 'cloud-heart', kind: 'view', aspect: 1.3333, what: t('まるい雲'),
    credit: { title: "Un nuage au-dessus de Crévoux (Hautes-Alpes) proche cascades (mai 2021).jpg", author: "Benoît Prieur", license: 'CC0', url: "https://commons.wikimedia.org/wiki/File:Un_nuage_au-dessus_de_Cr%C3%A9voux_(Hautes-Alpes)_proche_cascades_(mai_2021).jpg" } },
  { slug: 'foxglove', kind: 'view', aspect: 1.0, what: t('花のもよう'),
    credit: { title: "Foxglove Mah Jongg (6001023412).jpg", author: "Leslie Seaton from Seattle, WA, USA", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:Foxglove_Mah_Jongg_(6001023412).jpg" } },
  { slug: 'faucet', kind: 'view', aspect: 1.3333, what: t('じゃぐち'),
    credit: { title: "A hidden face.jpg", author: "sunshinecity from Italy", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:A_hidden_face.jpg" } },
  { slug: 'socket', kind: 'view', aspect: 0.75, what: t('コンセント'),
    credit: { title: "Danish Wall Socket.jpg", author: "Peter Lindberg from Stockholm, Sweden", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:Danish_Wall_Socket.jpg" } },
  { slug: 'cloud-dolphin', kind: 'view', aspect: 1.3333, what: t('雲'),
    credit: { title: "Dolphin Cloud (137567114).jpg", author: "Domenico Salvagnin from Legnaro, Italy", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:Dolphin_Cloud_(137567114).jpg" } },
  { slug: 'cloud-shark', kind: 'view', aspect: 1.7857, what: t('雲'),
    credit: { title: "SharkOrSubmarine4024617900.jpg", author: "Brian from Edmonton, Canada", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:SharkOrSubmarine4024617900.jpg" } },
  { slug: 'lorry', kind: 'view', aspect: 1.497, what: t('さびた台車'),
    credit: { title: "20190301 Völklingen Ironworks 07.jpg", author: "Flocci Nivis", license: 'CC BY 4.0', url: "https://commons.wikimedia.org/wiki/File:20190301_V%C3%B6lklingen_Ironworks_07.jpg" } },
  // 2026-12-05 追加：12 月・1 月の A お題（ユーザーが候補から選んだもの）
  { slug: 'frozen-bubble', kind: 'odai', aspect: 1.25, what: t('こおったシャボン玉'),
    credit: { title: "Frozen Bubble", author: "Me in ME", license: 'CC BY 2.0', url: "https://www.flickr.com/photos/12357841@N02/15814301149" } },
  { slug: 'kagami-mochi', kind: 'odai', aspect: 1.1933, what: t('鏡もち'),
    credit: { title: "Kagami Mochi in Tokyo area - CC0 - Dec 16 2019 01-07PM.jpeg", author: "Nesnad", license: 'CC0', url: "https://commons.wikimedia.org/wiki/File:Kagami_Mochi_in_Tokyo_area_-_CC0_-_Dec_16_2019_01-07PM.jpeg" } },
  { slug: 'manhole', kind: 'odai', aspect: 1.3333, what: t('マンホール'),
    credit: { title: "Manhole cover pareidolia.jpg", author: "Carlos ZGZ", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:Manhole_cover_pareidolia.jpg" } },
  { slug: 'stump', kind: 'ask', aspect: 1.4993, what: t('木の切り株'),
    credit: { title: "Barkless - Flickr - Clearly Ambiguous.jpg", author: "Scott Robinson from Rockville, MD, USA", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:Barkless_-_Flickr_-_Clearly_Ambiguous.jpg" } },
  { slug: 'rings', kind: 'ask', aspect: 1.5015, what: t('木の断面'),
    credit: { title: "Pareidolie Hölzern (34554131310).jpg", author: "kuhnmi", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:Pareidolie_H%C3%B6lzern_(34554131310).jpg" } },
  { slug: 'bark-eye', kind: 'view', aspect: 1.0, what: t('木の皮'),
    credit: { title: "Tree eye pareidolia in Jackson Park.jpg", author: "AlphaBeta135", license: 'CC BY 4.0', url: "https://commons.wikimedia.org/wiki/File:Tree_eye_pareidolia_in_Jackson_Park.jpg" } },
  { slug: 'panda-stump', kind: 'view', aspect: 1.3333, what: t('切り株'),
    credit: { title: "Dřevěná-panda1.jpg", author: "Mgr. Zdeněk Kubeš", license: 'CC BY 2.5', url: "https://commons.wikimedia.org/wiki/File:D%C5%99ev%C4%9Bn%C3%A1-panda1.jpg" } },
  { slug: 'mushroom', kind: 'odai', aspect: 1.2766, what: t('きのこ'),
    credit: { title: "Lion-face mushroom (21839974418).jpg", author: "Peter Stevens from Seattle", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:Lion-face_mushroom_(21839974418).jpg" } },
  { slug: 'rock-bear', kind: 'view', aspect: 1.2837, what: t('海辺の岩'),
    credit: { title: "Pedra do oso (3680405649).jpg", author: "amaianos from Galicia", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:Pedra_do_oso_(3680405649).jpg" } },
  // 2026-12 追加（見立ての幅が広がるもの）。見え方はまだない → 「サンプルを描く」で描くとつながりに出る
  { slug: 'fireball', kind: 'view', aspect: 1.1494, what: t('火の玉'),
    credit: { title: "Ghoul in the Fireball.jpg", author: "Michael Au", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:Ghoul_in_the_Fireball.jpg" } },
  { slug: 'wheel', kind: 'view', aspect: 1.6, what: t('車のホイール'),
    credit: { title: "Pareidolie Grimming - Flickr - kuhnmi.jpg", author: "kuhnmi", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:Pareidolie_Grimming_-_Flickr_-_kuhnmi.jpg" } },
  { slug: 'cloud-scar', kind: 'view', aspect: 0.75, what: t('白い雲'),
    credit: { title: "Harry Potter scar cloud.jpg", author: "Packer1028", license: 'CC0', url: "https://commons.wikimedia.org/wiki/File:Harry_Potter_scar_cloud.jpg" } },
  { slug: 'cloud-gulf', kind: 'view', aspect: 1.5, what: t('もくもく雲'),
    credit: { title: "Persian Gulf Shaped Clouds.jpg", author: "Ezra S F", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:Persian_Gulf_Shaped_Clouds.jpg" } },
  { slug: 'rusty-machine', kind: 'view', aspect: 1.3333, what: t('さびた機械'),
    credit: { title: "Pareidolia.jpg", author: "Thom Quine", license: 'CC BY 3.0', url: "https://commons.wikimedia.org/wiki/File:Pareidolia.jpg" } },
  { slug: 'driftwood', kind: 'view', aspect: 1.5028, what: t('流木'),
    credit: { title: "2009-365-184 Spotted- Azzie The Elusive Arizona Monster (3686042750).jpg", author: "cogdogblog", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:2009-365-184_Spotted-_Azzie_The_Elusive_Arizona_Monster_(3686042750).jpg" } },
  { slug: 'roots', kind: 'view', aspect: 1.3333, what: t('森の木の根'),
    credit: { title: "2021-04-20 17-30-50 bois.jpg", author: "Thomas Bresson", license: 'CC BY 4.0', url: "https://commons.wikimedia.org/wiki/File:2021-04-20_17-30-50_bois.jpg" } },
  { slug: 'cumulus', kind: 'view', aspect: 1.3333, what: t('入道雲'),
    credit: { title: "Towering white cumulus cloud against a vibrant blue sky framed by trees - 2026.jpg", author: "AzureNP", license: 'CC0', url: "https://commons.wikimedia.org/wiki/File:Towering_white_cumulus_cloud_against_a_vibrant_blue_sky_framed_by_trees_-_2026.jpg" } },
  { slug: 'balloon-shadow', kind: 'view', aspect: 1.1919, what: t('風船の影'),
    credit: { title: "The shadow of balloons in summer - filtered rainbow, san francisco (2012) (7443381960).jpg", author: "torbakhopper", license: 'CC BY 2.0', url: "https://commons.wikimedia.org/wiki/File:The_shadow_of_balloons_in_summer_-_filtered_rainbow,_san_francisco_(2012)_(7443381960).jpg" } },
  { slug: 'smoke', kind: 'view', aspect: 0.5625, what: t('花火のけむり'),
    credit: { title: "A cloud of smoke left after a firework.jpg", author: "Horizon206", license: 'CC0', url: "https://commons.wikimedia.org/wiki/File:A_cloud_of_smoke_left_after_a_firework.jpg" } },
];

const BASE = import.meta.env.BASE_URL;
export const samplePhotoURL = (slug: string) => `${BASE}samples/photos/${slug}.jpg`;
