/**
 * Demo data for Czech audiobook player.
 * Cover images use picsum.photos with deterministic seeds.
 * Chapter fileHref values are null (placeholder for real audio files).
 * Total duration for each book equals the exact sum of its chapter durations.
 */

const DEMO_BOOKS = [
  // ── 1. Sci-fi ──────────────────────────────────────────────
  {
    id: "book-001",
    title: "Poslední signál z Europay",
    author: "Martin Kodera",
    narrator: "Otakar Brousek ml.",
    coverUrl: "https://picsum.photos/seed/europa-signal/400/400",
    duration: 28280, // 7.86 h
    genre: "sci-fi",
    sub: "hard sci-fi",
    series: { name: "Jupiterovy mesice", part: 1, total: 3 },
    description:
      "Rok 2187. Posadka stanice Meridian na Europe zachyti signal, ktery nemuze pochazet od zadneho znameho zdroje. Tajemstvi pod ledovou krustu mohou zmenit osud lidstva.",
    chapters: [
      { index: 0, title: "Prolog — Ticho pod ledem", duration: 1320, fileHref: null },
      { index: 1, title: "Stanice Meridian", duration: 2640, fileHref: null },
      { index: 2, title: "Anomalie v sektoru 7", duration: 2580, fileHref: null },
      { index: 3, title: "Prvni ponor", duration: 2700, fileHref: null },
      { index: 4, title: "Ozvena z hlubin", duration: 2460, fileHref: null },
      { index: 5, title: "Karantena", duration: 2340, fileHref: null },
      { index: 6, title: "Biologicky protokol", duration: 2700, fileHref: null },
      { index: 7, title: "Kontakt", duration: 2580, fileHref: null },
      { index: 8, title: "Rozhodnuti kapitanky Lin", duration: 2520, fileHref: null },
      { index: 9, title: "Ustup k povrchu", duration: 2700, fileHref: null },
      { index: 10, title: "Posledni signal", duration: 2460, fileHref: null },
      { index: 11, title: "Epilog — Novy zacatek", duration: 1280, fileHref: null },
    ],
  },

  // ── 2. Sci-fi ──────────────────────────────────────────────
  {
    id: "book-002",
    title: "Simulace prachu",
    author: "Tereza Novakova",
    narrator: "Jaroslav Plesl",
    coverUrl: "https://picsum.photos/seed/simulace-prachu/400/400",
    duration: 25620, // 7.12 h
    genre: "sci-fi",
    sub: "dystopie",
    series: null,
    description:
      "V Praze roku 2065 jsou vzpominky komoditou. Programator Lukas objevi ve vlastni pameti stopy, ktere si nikdy nevytvoril, a zacina pochybovat o tom, co je skutecne.",
    chapters: [
      { index: 0, title: "Sberatel vzpominek", duration: 2340, fileHref: null },
      { index: 1, title: "Pamet, ktera neni moje", duration: 2580, fileHref: null },
      { index: 2, title: "Podzemni trh", duration: 2160, fileHref: null },
      { index: 3, title: "Holograficka stopa", duration: 2700, fileHref: null },
      { index: 4, title: "Duvera v system", duration: 2460, fileHref: null },
      { index: 5, title: "Rekalibrace", duration: 2700, fileHref: null },
      { index: 6, title: "Kolaps fasady", duration: 2340, fileHref: null },
      { index: 7, title: "Skutecny prach", duration: 2160, fileHref: null },
      { index: 8, title: "Probuzeni", duration: 1980, fileHref: null },
      { index: 9, title: "Za horizontem simulace", duration: 2400, fileHref: null },
      { index: 10, title: "Navrat do prachu", duration: 1800, fileHref: null },
    ],
  },

  // ── 3. Fantasy ─────────────────────────────────────────────
  {
    id: "book-003",
    title: "Kosti a koreni",
    author: "Viktor Dusek",
    narrator: "Sasa Rasilov",
    coverUrl: "https://picsum.photos/seed/kosti-koreni/400/400",
    duration: 37980, // 10.55 h
    genre: "fantasy",
    sub: "epicka fantasy",
    series: { name: "Kroniky Sedmihori", part: 2, total: 5 },
    description:
      "Bylinkarka Bozena se vydava na nebezpecnou pout pres Sedmihori, aby nasla lecivou bylinu, ktera muze zachranit jejiho umirajiciho dedecka. Na ceste narazi na valku mezi starymi bohy.",
    chapters: [
      { index: 0, title: "Dedova nemoc", duration: 2700, fileHref: null },
      { index: 1, title: "Odchod z Lesnic", duration: 2580, fileHref: null },
      { index: 2, title: "Prusmyk Havrani skaly", duration: 2700, fileHref: null },
      { index: 3, title: "Setkani s Korenarem", duration: 2640, fileHref: null },
      { index: 4, title: "Trh v Kamenne Lhote", duration: 2400, fileHref: null },
      { index: 5, title: "Noc v ruinach chramu", duration: 2700, fileHref: null },
      { index: 6, title: "Ohen starych bohu", duration: 2580, fileHref: null },
      { index: 7, title: "Zrazena duvera", duration: 2460, fileHref: null },
      { index: 8, title: "Udoli kosti", duration: 2700, fileHref: null },
      { index: 9, title: "Bylina na vrcholu", duration: 2520, fileHref: null },
      { index: 10, title: "Cena za uzdraveni", duration: 2700, fileHref: null },
      { index: 11, title: "Navrat Korenare", duration: 2640, fileHref: null },
      { index: 12, title: "Bitva u Sedmi pramenu", duration: 2700, fileHref: null },
      { index: 13, title: "Dedovo tajemstvi", duration: 2460, fileHref: null },
      { index: 14, title: "Epilog — Novy korenar", duration: 1500, fileHref: null },
    ],
  },

  // ── 4. Fantasy ─────────────────────────────────────────────
  {
    id: "book-004",
    title: "Stribrna vez",
    author: "Jana Prochazkova",
    narrator: "Tatiana Vilhelmova",
    coverUrl: "https://picsum.photos/seed/stribrna-vez/400/400",
    duration: 32880, // 9.13 h
    genre: "fantasy",
    sub: "mestska fantasy",
    series: null,
    description:
      "V soucasne Praze se oteviraji praskliny do jineho sveta. Knihovnice Klara zjisti, ze jeji rodina po generace strazila branu ukrytou v Klementinu.",
    chapters: [
      { index: 0, title: "Zvlastni kniha v depozitari", duration: 2580, fileHref: null },
      { index: 1, title: "Prasklina v Klementinu", duration: 2700, fileHref: null },
      { index: 2, title: "Babickin denik", duration: 2460, fileHref: null },
      { index: 3, title: "Na druhe strane", duration: 2700, fileHref: null },
      { index: 4, title: "Mesto ze stribra", duration: 2640, fileHref: null },
      { index: 5, title: "Strazci brany", duration: 2580, fileHref: null },
      { index: 6, title: "Zrada v knihovne", duration: 2700, fileHref: null },
      { index: 7, title: "Utok z prasklin", duration: 2700, fileHref: null },
      { index: 8, title: "Spojenectvi dvou svetu", duration: 2700, fileHref: null },
      { index: 9, title: "Bitva na Karlove moste", duration: 2700, fileHref: null },
      { index: 10, title: "Zapeceteni brany", duration: 2580, fileHref: null },
      { index: 11, title: "Nova knihovnice", duration: 2340, fileHref: null },
      { index: 12, title: "Epilog — Svetlo v Klementinu", duration: 1500, fileHref: null },
    ],
  },

  // ── 5. Thriller ────────────────────────────────────────────
  {
    id: "book-005",
    title: "Cerna voda",
    author: "Pavel Beranek",
    narrator: "Ivan Trojan",
    coverUrl: "https://picsum.photos/seed/cerna-voda/400/400",
    duration: 35780, // 9.94 h
    genre: "thriller",
    sub: "krimi thriller",
    series: { name: "Komisar Horak", part: 3, total: 4 },
    description:
      "V malomeste na jihu Moravy zmizi telo z marnice. Komisar Horak zjisti, ze zmizeni souvisi s davnou ekologickou katastrofou, kterou se nekdo snazi ututlat.",
    chapters: [
      { index: 0, title: "Prazdna marnice", duration: 2580, fileHref: null },
      { index: 1, title: "Komisar Horak se vraci", duration: 2700, fileHref: null },
      { index: 2, title: "Stare spisy", duration: 2640, fileHref: null },
      { index: 3, title: "Kontaminovana puda", duration: 2700, fileHref: null },
      { index: 4, title: "Svedek, ktery mlci", duration: 2580, fileHref: null },
      { index: 5, title: "Nocni navsteva", duration: 2460, fileHref: null },
      { index: 6, title: "Druhe zmizeni", duration: 2700, fileHref: null },
      { index: 7, title: "Stopy v bahne", duration: 2580, fileHref: null },
      { index: 8, title: "Starostova minulost", duration: 2700, fileHref: null },
      { index: 9, title: "Pod tovarnou", duration: 2640, fileHref: null },
      { index: 10, title: "Obkliceni", duration: 2700, fileHref: null },
      { index: 11, title: "Zpoved u cerne vody", duration: 2700, fileHref: null },
      { index: 12, title: "Pravda vyjde na povrch", duration: 2580, fileHref: null },
      { index: 13, title: "Epilog — Ticha Morava", duration: 1520, fileHref: null },
    ],
  },

  // ── 6. Humor ───────────────────────────────────────────────
  {
    id: "book-006",
    title: "Jak jsem (ne)zvladl dospelost",
    author: "Tomas Hajek",
    narrator: "Vojtech Kotek",
    coverUrl: "https://picsum.photos/seed/nezvladl-dospelost/400/400",
    duration: 21660, // 6.02 h
    genre: "humor",
    sub: "autobiograficky humor",
    series: null,
    description:
      "Satiricke vzpominky tricatnika z Brna, ktery se snazi zvladnout hypoteku, vztah a psa s poruchou osobnosti. Smich zarucen.",
    chapters: [
      { index: 0, title: "Pes s diagnozou", duration: 2580, fileHref: null },
      { index: 1, title: "Hypoteka pro optimisty", duration: 2700, fileHref: null },
      { index: 2, title: "Svatba u Svitavy", duration: 2460, fileHref: null },
      { index: 3, title: "Sousedi a jejich gril", duration: 2340, fileHref: null },
      { index: 4, title: "Team-building z pekla", duration: 2700, fileHref: null },
      { index: 5, title: "Jak jsem opravoval kotel", duration: 2580, fileHref: null },
      { index: 6, title: "Dovolena v Chorvatsku", duration: 2700, fileHref: null },
      { index: 7, title: "Navrat k rodicum", duration: 2340, fileHref: null },
      { index: 8, title: "Epilog — Porad nedospely", duration: 1260, fileHref: null },
    ],
  },

  // ── 7. Historicky ──────────────────────────────────────────
  {
    id: "book-007",
    title: "Plamen nad Lipany",
    author: "Radka Selingerova",
    narrator: "Viktor Preiss",
    coverUrl: "https://picsum.photos/seed/plamen-lipany/400/400",
    duration: 41060, // 11.41 h
    genre: "historicky",
    sub: "historicky roman",
    series: { name: "Husitska trilogie", part: 1, total: 3 },
    description:
      "Rozsahly historicky roman zachycujici osudy tri rodin behem husitskych valek. Od kazani Mistra Jana Husa po bitvu u Lipan.",
    chapters: [
      { index: 0, title: "Prolog — Betlemska kaple, 1412", duration: 2100, fileHref: null },
      { index: 1, title: "Kovar z Tabora", duration: 2700, fileHref: null },
      { index: 2, title: "Sestry z klastera", duration: 2580, fileHref: null },
      { index: 3, title: "Hranice v Kostnici", duration: 2700, fileHref: null },
      { index: 4, title: "Prazska defenestrace", duration: 2640, fileHref: null },
      { index: 5, title: "Zizkuv boj", duration: 2700, fileHref: null },
      { index: 6, title: "Vozova hradba", duration: 2700, fileHref: null },
      { index: 7, title: "Mor v Kutne Hore", duration: 2580, fileHref: null },
      { index: 8, title: "Zkouska viry", duration: 2700, fileHref: null },
      { index: 9, title: "Novy hejtman", duration: 2640, fileHref: null },
      { index: 10, title: "Krizovatka u Nemeckeho Brodu", duration: 2700, fileHref: null },
      { index: 11, title: "Diplomacie a mec", duration: 2580, fileHref: null },
      { index: 12, title: "Pred bitvou", duration: 2700, fileHref: null },
      { index: 13, title: "Lipany", duration: 2700, fileHref: null },
      { index: 14, title: "Dozvuky valky", duration: 2700, fileHref: null },
      { index: 15, title: "Epilog — Popel a nadeje", duration: 1640, fileHref: null },
    ],
  },

  // ── 8. Non-fiction ─────────────────────────────────────────
  {
    id: "book-008",
    title: "Mysl bez autopilota",
    author: "Katerina Fialova",
    narrator: "Martha Issova",
    coverUrl: "https://picsum.photos/seed/mysl-autopilot/400/400",
    duration: 25200, // 7.00 h
    genre: "nonfiction",
    sub: "psychologie a osobni rozvoj",
    series: null,
    description:
      "Popularizacni kniha o vedomem rozhodovani. Autorka, kognitivni psycholozka, vysvetluje, proc delame spatna rozhodnuti a jak se tomu branit.",
    chapters: [
      { index: 0, title: "Uvod — Proc je mozek liny", duration: 2100, fileHref: null },
      { index: 1, title: "System 1 a System 2 po cesku", duration: 2700, fileHref: null },
      { index: 2, title: "Kognitivni zkresleni na kazdy den", duration: 2700, fileHref: null },
      { index: 3, title: "Emoce jako kompas", duration: 2580, fileHref: null },
      { index: 4, title: "Rozhodovani pod tlakem", duration: 2520, fileHref: null },
      { index: 5, title: "Digitalni preplneni", duration: 2400, fileHref: null },
      { index: 6, title: "Zvyky a ritualy", duration: 2700, fileHref: null },
      { index: 7, title: "Mindfulness bez ezoteriky", duration: 2580, fileHref: null },
      { index: 8, title: "Praxe vedomeho zivota", duration: 2520, fileHref: null },
      { index: 9, title: "Zaver — Vypnout autopilota", duration: 2400, fileHref: null },
    ],
  },
];

export { DEMO_BOOKS };
