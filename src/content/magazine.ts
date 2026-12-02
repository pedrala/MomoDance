export type MagazineTip = {
  title: string;
  body: string;
};

export type MagazineGenre = {
  name: string;
  image: string;
  imageAlt: string;
  summary: string;
  pieces: string;
};

export type MagazineArticle = {
  kicker: string;
  title: string;
  date: string;
  image: string;
  imageAlt: string;
  lead: string;
  tips: MagazineTip[];
  genreKicker: string;
  genreTitle: string;
  genreLead: string;
  genres: MagazineGenre[];
  close: string;
};

export type MagazinePage = {
  title: string;
  sub: string;
  article: MagazineArticle;
};

const MAGAZINE_KO: MagazinePage = {
  title: "매거진",
  sub: "댄서를 위한 코디 노트",
  article: {
    kicker: "코디",
    title: "수업 전에 고르는 연습실 코디",
    date: "2026.12.02",
    image: "/products/black-cargo-street.jpg",
    imageAlt: "블랙 카고 팬츠와 크롭 집업을 입은 연습실 룩",
    lead: "취미로 춤을 춰도, 거울에 먼저 보이는 건 동작보다 옷일 때가 많습니다. 동작이 잘 보이고 수업 내내 편한 연습실 코디는 이렇게 고르면 됩니다.",
    tips: [
      {
        title: "상의는 팔을 든 상태로",
        body: "오버핏이나 살짝 짧은 기장이 턴과 웨이브에 편합니다. 어깨가 당기면 한 치수 올려 보세요. 너무 긴 소매는 손등까지 덮지 않게 한 번 접어 둡니다.",
      },
      {
        title: "하의는 앉고 점프할 여유",
        body: "와이드와 카고는 평소보다 한 치수가 안전합니다. 레깅스나 바이커숏은 신축이 좋으면 평소 사이즈로도 충분해요. 밑단이 신발 끈에 걸리면 기장을 짧게 잡습니다.",
      },
      {
        title: "색은 하나로 모으기",
        body: "블랙을 베이스로 두고 라벤더나 카키 포인트를 하나만 올리면 연습실 조명에서도 실루엣이 또렷합니다. 패턴은 상의나 하의 중 한쪽에만 두는 편이 안무가 잘 보입니다.",
      },
      {
        title: "레이어는 벗기 쉽게",
        body: "워밍업용 집업은 지퍼가 편한 것을 고르세요. 안에 탱크나 짧은 티를 받쳐 두면, 더워졌을 때 바로 벗어도 코디가 무너지지 않습니다.",
      },
    ],
    genreKicker: "장르",
    genreTitle: "장르가 바뀌면 실루엣도 바꿉니다",
    genreLead:
      "같은 연습실이라도 곡의 장르가 달라지면 잘 보이는 옷이 달라집니다. 힙합, 걸스 힙합, 케이팝, 하우스를 기준으로 수업 전에 고르기 쉬운 조합입니다.",
    genres: [
      {
        name: "힙합",
        image: "/products/khaki-graphic-cargo-look.jpg",
        imageAlt: "그래픽 티와 카키 카고 팬츠를 맞춘 힙합 룩",
        summary:
          "그루브가 몸에 얹히는 장르입니다. 실루엣이 커야 바운스와 풋워크가 거울에서 먼저 읽힙니다.",
        pieces:
          "그래픽 티나 오버핏 후드에 카고, 또는 와이드 데님을 매치하세요. 카키·블랙·인디고 중 하나로 색을 모으고, 프린트는 상의에만 둡니다. 모자는 안무를 보는 수업에서는 벗는 편이 얼굴 선과 방향이 잘 보입니다.",
      },
      {
        name: "걸스 힙합",
        image: "/products/lavender-zip-short.jpg",
        imageAlt: "라벤더 집업과 숏 팬츠를 입은 걸스 힙합 룩",
        summary:
          "힙합의 여유에 짧은 기장과 포인트 컬러를 더합니다. 허리와 다리 라인이 보여야 히트와 고립이 또렷합니다.",
        pieces:
          "크롭 집업이나 짧은 슬리브에 바이커숏, 또는 하이웨스트 와이드를 입으세요. 라벤더처럼 밝은 색은 한 피스만 고릅니다. 허리가 계속 드러나면 탱크를 한 장 받쳐, 점프해도 코디가 흐트러지지 않게 합니다.",
      },
      {
        name: "케이팝",
        image: "/products/metallic-track-set.jpg",
        imageAlt: "메탈 포인트가 있는 트랙 세트",
        summary:
          "군무에서는 팀의 라인이 맞아야 합니다. 세트로 보이되, 동작이 막히지 않을 만큼만 맞춥니다.",
        pieces:
          "트랙 세트, 또는 집업과 조거를 같은 톤으로 맞추세요. 네온이나 메탈 포인트는 재킷 하나로 끝내고 바지는 무지로 둡니다. 소매와 밑단 기장을 팀과 비슷하게 맞추면 대형에서도 정돈돼 보입니다.",
      },
      {
        name: "하우스",
        image: "/products/lavender-longsleeve-wide.jpg",
        imageAlt: "롱슬리브와 와이드 팬츠를 입은 하우스 룩",
        summary:
          "풋워크와 잭이 많은 장르입니다. 상의는 몸에 붙고, 하의는 다리가 보이게 넓을 때 스텝이 살아납니다.",
        pieces:
          "슬림한 롱슬리브나 탱크에 와이드 팬츠를 매치하세요. 밑단은 발등 위로 올려 스텝이 가리지 않게 합니다. 바지 패턴보다 단색이 풋워크를 더 또렷하게 보여 줍니다.",
      },
    ],
    close:
      "장르가 바뀌는 날에는 신발만 바꿔도 인상이 달라집니다. 실루엣은 위의 기준으로 두고, 포인트 컬러 하나만 그날 곡에 맞춰 고르면 됩니다.",
  },
};

const MAGAZINE_EN: MagazinePage = {
  title: "Magazine",
  sub: "Outfit notes for dancers",
  article: {
    kicker: "Styling",
    title: "A studio outfit to pick before class",
    date: "2026.12.02",
    image: "/products/black-cargo-street.jpg",
    imageAlt: "Studio look with black cargo pants and a cropped zip jacket",
    lead: "Even in a hobby class, the mirror often shows the outfit before the move. A studio look that reads clearly and stays comfortable is easier to build than it looks.",
    tips: [
      {
        title: "Check the top with your arms up",
        body: "An oversized or slightly cropped top moves better through turns and waves. If the shoulder pulls, go up one size. Fold a long sleeve once so it does not cover the back of your hand.",
      },
      {
        title: "Leave room to sit and jump",
        body: "Wide and cargo pants are safer one size up from what you wear every day. Leggings and biker shorts can stay at your usual size when the stretch is good. Shorten the hem if it catches a shoelace.",
      },
      {
        title: "Keep the color to one point",
        body: "A black base plus one lavender or khaki accent stays clear under studio lights. Put a pattern on either the top or the bottom, so the choreography stays easy to read.",
      },
      {
        title: "Layer something you can take off",
        body: "Pick a warm-up zip with an easy zipper. A tank or short tee underneath means you can peel the jacket off mid-class and the outfit still holds.",
      },
    ],
    genreKicker: "Genre",
    genreTitle: "Change the silhouette when the genre changes",
    genreLead:
      "The same studio reads differently once the track changes. These are easy combinations for hip-hop, girls hip-hop, K-pop, and house.",
    genres: [
      {
        name: "Hip-hop",
        image: "/products/khaki-graphic-cargo-look.jpg",
        imageAlt: "Hip-hop look with a graphic tee and khaki cargo pants",
        summary:
          "The groove sits on the body. A bigger silhouette lets the bounce and footwork read first in the mirror.",
        pieces:
          "Pair a graphic tee or oversized hoodie with cargo pants or wide denim. Keep the color to khaki, black, or indigo, and put the print on the top only. In a class where people watch the choreography, a cap hides the face line, so leave it off.",
      },
      {
        name: "Girls hip-hop",
        image: "/products/lavender-zip-short.jpg",
        imageAlt: "Girls hip-hop look with a lavender zip jacket and shorts",
        summary:
          "Hip-hop ease, plus a shorter length and one accent color. The waist and leg line need to show so hits and isolations stay clear.",
        pieces:
          "Wear a cropped zip or short sleeve with biker shorts or high-waist wide pants. Use a bright color like lavender on one piece only. If the waist stays bare, add a tank so jumps do not undo the outfit.",
      },
      {
        name: "K-pop",
        image: "/products/metallic-track-set.jpg",
        imageAlt: "Track set with a metallic accent",
        summary:
          "Group choreography needs the line to match. Look like a set, but only as fitted as the movement allows.",
        pieces:
          "Match a track set, or a zip jacket and joggers, in one tone. Stop a neon or metallic accent at the jacket and keep the pants plain. Align sleeve and hem lengths with the team so the formation still looks tidy.",
      },
      {
        name: "House",
        image: "/products/lavender-longsleeve-wide.jpg",
        imageAlt: "House look with a long-sleeve top and wide pants",
        summary:
          "Footwork and jacking need a close top and wide legs, so the steps stay visible.",
        pieces:
          "Pair a slim long sleeve or tank with wide pants. Keep the hem above the instep so it does not cover the step. A solid pant reads the footwork more clearly than a pattern.",
      },
    ],
    close:
      "On a day the genre switches, changing shoes is enough to shift the impression. Keep the silhouette above, and pick one accent color for that track.",
  },
};

const MAGAZINE_JA: MagazinePage = {
  title: "マガジン",
  sub: "ダンサーのためのコーディネート",
  article: {
    kicker: "コーデ",
    title: "レッスン前に選ぶスタジオコーデ",
    date: "2026.12.02",
    image: "/products/black-cargo-street.jpg",
    imageAlt: "ブラックカーゴパンツとクロップジップのスタジオルック",
    lead: "趣味のレッスンでも、鏡に先に映るのは動きより服ということがよくあります。動きが見えて、最後まで楽なスタジオコーデはこう選ぶと迷いません。",
    tips: [
      {
        title: "トップスは腕を上げて確認",
        body: "オーバーサイズか、少し短めの丈がターンやウェーブで楽です。肩が張るならワンサイズ上げてください。長すぎる袖は手の甲まで覆わないよう一度折ります。",
      },
      {
        title: "ボトムは座って跳べる余裕",
        body: "ワイドやカーゴは普段よりワンサイズ上が安心です。レギンスやバイカーショーツは伸縮がよければ普段のサイズでも足ります。裾が靴ひもに引っかかるなら丈を短くします。",
      },
      {
        title: "色はポイントを一つに",
        body: "ブラックをベースに、ラベンダーかカーキを一つだけ足すとスタジオの照明でもシルエットがはっきりします。柄はトップスかボトムのどちらかだけにすると振付が見えやすくなります。",
      },
      {
        title: "レイヤーは脱ぎやすく",
        body: "ウォームアップ用のジップは、ファスナーがスムーズなものを。中にタンクや短めのTを着ておけば、暑くなって脱いでもコーデが崩れません。",
      },
    ],
    genreKicker: "ジャンル",
    genreTitle: "ジャンルが変わればシルエットも変える",
    genreLead:
      "同じスタジオでも曲が変わると、よく見える服は変わります。ヒップホップ、ガールズヒップホップ、K-POP、ハウス向けに、レッスン前に選びやすい組み合わせです。",
    genres: [
      {
        name: "ヒップホップ",
        image: "/products/khaki-graphic-cargo-look.jpg",
        imageAlt: "グラフィックTとカーキのカーゴを合わせたヒップホップルック",
        summary:
          "グルーヴが体に乗るジャンルです。シルエットが大きいほど、バウンスとフットワークが鏡で先に読めます。",
        pieces:
          "グラフィックTかオーバーサイズのフーディに、カーゴかワイドデニムを合わせます。色はカーキ、ブラック、インディゴのどれかにまとめ、プリントはトップスだけに。振付を見るレッスンではキャップを外すと、顔のラインと向きが見えやすくなります。",
      },
      {
        name: "ガールズヒップホップ",
        image: "/products/lavender-zip-short.jpg",
        imageAlt: "ラベンダーのジップとショートパンツのガールズヒップホップルック",
        summary:
          "ヒップホップのゆとりに、短めの丈とポイントカラーを足します。ウエストと脚のラインが見えると、ヒットとアイソレーションがはっきりします。",
        pieces:
          "クロップジップか短めのスリーブに、バイカーショーツかハイウエストのワイドを。ラベンダーのような明るい色は一枚だけ。ウエストが出続けるならタンクを一枚重ね、ジャンプしてもコーデが崩れないようにします。",
      },
      {
        name: "K-POP",
        image: "/products/metallic-track-set.jpg",
        imageAlt: "メタリックのポイントがあるトラックセット",
        summary:
          "群舞ではチームのラインが揃うことが先です。セットに見せつつ、動きが止まらない丈に留めます。",
        pieces:
          "トラックセットか、ジップとジョガーを同じトーンで合わせます。ネオンやメタリックはジャケット一枚で止め、パンツは無地に。袖と裾の丈をチームと揃えると、フォーメーションでも整って見えます。",
      },
      {
        name: "ハウス",
        image: "/products/lavender-longsleeve-wide.jpg",
        imageAlt: "ロングスリーブとワイドパンツのハウスルック",
        summary:
          "フットワークとジャッキングが多いジャンルです。トップスは体に沿い、ボトムは脚が見える幅があるとステップが生きます。",
        pieces:
          "スリムなロングスリーブかタンクにワイドパンツを合わせます。裾は甲より上にして、ステップを隠さないように。パンツは柄より無地の方がフットワークがはっきり見えます。",
      },
    ],
    close:
      "ジャンルが変わる日は、シューズを変えるだけでも印象が変わります。シルエットは上の基準のまま、ポイントカラーをその曲に一つだけ合わせてください。",
  },
};

export function getMagazine(locale: string): MagazinePage {
  switch (locale) {
    case "en":
      return MAGAZINE_EN;
    case "ja":
      return MAGAZINE_JA;
    default:
      return MAGAZINE_KO;
  }
}
