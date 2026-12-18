/*
 * Graduated Arabic Letter & Reading Engine (28 letters).
 *
 * IMPORTANT SOURCE NOTICE:
 * Example words, syllables, and short sentences here are general Arabic
 * instructional practice samples generated for the interactive learning engine
 * and games. They are NOT copied from or attributed to the official textbook
 * «العربية لغتي» (which awaits the original PDF upload and verification).
 */

export type IllustrationKey =
  | "rabbit"
  | "duck"
  | "apple"
  | "fox"
  | "camel"
  | "horse"
  | "sheep"
  | "bear"
  | "corn"
  | "pomegranate"
  | "giraffe"
  | "fish"
  | "sun"
  | "falcon"
  | "frog"
  | "plane"
  | "envelope"
  | "grapes"
  | "gazelle"
  | "butterfly"
  | "pen"
  | "book"
  | "lemon"
  | "banana"
  | "bee"
  | "crescent"
  | "flower"
  | "hand";

export type SimilarGroupId =
  | "alef-waw-ya"
  | "ba-ta-tha"
  | "jim-ha-kha"
  | "dal-dhal"
  | "ra-za"
  | "sin-shin"
  | "sad-dad"
  | "ta-za"
  | "ayn-ghayn"
  | "fa-qaf"
  | "kaf-lam"
  | "mim-nun-ha";

export interface LetterForms {
  isolated: string;
  initial: string;
  medial: string;
  final: string;
  /** Whether the letter connects to the letter that follows it (to the left). */
  connectsLeft: boolean;
  visualTip: string;
}

export interface LetterHarakat {
  fatha: string;
  damma: string;
  kasra: string;
  sukun: string;
  shadda: string;
}

export interface LetterMadd {
  alif: string;
  waw: string;
  ya: string;
}

export interface LetterTanween {
  fath: string;
  damm: string;
  kasr: string;
}

export interface PracticeWord {
  word: string;
  plainWord: string;
  syllables: string[];
  meaning: string;
}

export interface MissingLetterChallenge {
  prefix: string;
  suffix: string;
  targetForm: string;
  positionLabel: "أول الكلمة" | "وسط الكلمة" | "آخر الكلمة" | "منفصل";
  fullWord: string;
  distractors: string[];
}

export interface ReadingComprehension {
  sentence: string;
  question: string;
  options: [string, string, string];
  correctIndex: number;
}

export interface ArabicLetterData {
  id: string;
  order: number;
  symbol: string;
  name: string;
  /** Optional ID matching curriculumUnits item id when covered in Semester 1 TOC. */
  curriculumItemId: string | null;
  similarGroupId: SimilarGroupId;
  similarHint: string;
  forms: LetterForms;
  harakat: LetterHarakat;
  madd: LetterMadd;
  tanween: LetterTanween;
  exampleWord: {
    word: string;
    plainWord: string;
    syllables: string[];
    meaning: string;
    illustrationKey: IllustrationKey;
    imageAlt: string;
  };
  practiceWords: PracticeWord[];
  missingChallenge: MissingLetterChallenge;
  reading: ReadingComprehension;
}

type RawLetterSpec = {
  id: string;
  order: number;
  symbol: string;
  name: string;
  base: string;
  connectsLeft: boolean;
  curriculumItemId: string | null;
  similarGroupId: SimilarGroupId;
  similarHint: string;
  visualTip: string;
  forms: [isolated: string, initial: string, medial: string, final: string];
  exampleWord: {
    word: string;
    plainWord: string;
    syllables: string[];
    meaning: string;
    illustrationKey: IllustrationKey;
    imageAlt: string;
  };
  practiceWords: PracticeWord[];
  missingChallenge: MissingLetterChallenge;
  reading: ReadingComprehension;
  shaddaOverride?: string;
  tanweenFathOverride?: string;
  maddOverrides?: Partial<LetterMadd>;
};

function makeLetter(spec: RawLetterSpec): ArabicLetterData {
  const b = spec.base;
  return {
    id: spec.id,
    order: spec.order,
    symbol: spec.symbol,
    name: spec.name,
    curriculumItemId: spec.curriculumItemId,
    similarGroupId: spec.similarGroupId,
    similarHint: spec.similarHint,
    forms: {
      isolated: spec.forms[0],
      initial: spec.forms[1],
      medial: spec.forms[2],
      final: spec.forms[3],
      connectsLeft: spec.connectsLeft,
      visualTip: spec.visualTip,
    },
    harakat: {
      fatha: `${b}َ`,
      damma: `${b}ُ`,
      kasra: `${b}ِ`,
      sukun: `${b}ْ`,
      shadda: spec.shaddaOverride ?? `${b}َّ`,
    },
    madd: {
      alif: spec.maddOverrides?.alif ?? `${b}َا`,
      waw: spec.maddOverrides?.waw ?? `${b}ُو`,
      ya: spec.maddOverrides?.ya ?? `${b}ِي`,
    },
    tanween: {
      fath: spec.tanweenFathOverride ?? `${b}ًا`,
      damm: `${b}ٌ`,
      kasr: `${b}ٍ`,
    },
    exampleWord: spec.exampleWord,
    practiceWords: spec.practiceWords,
    missingChallenge: spec.missingChallenge,
    reading: spec.reading,
  };
}

export const ARABIC_LETTERS: ArabicLetterData[] = [
  makeLetter({
    id: "alef",
    order: 1,
    symbol: "أ",
    name: "الألف",
    base: "أ",
    connectsLeft: false,
    curriculumItemId: "u1-i3",
    similarGroupId: "alef-waw-ya",
    similarHint: "الألف خط عمودي مستقيم وتقف فوقه الهمزة أ، ولا يتصل بالحرف الذي بعده.",
    visualTip: "حرف لا يمسك الحرف الذي بعده: يتصل فقط بما قبله مثل: فَأْس.",
    forms: ["أ", "أ", "ـأ", "ـأ"],
    maddOverrides: { alif: "آ", waw: "أُو", ya: "إِي" },
    tanweenFathOverride: "أً",
    exampleWord: {
      word: "أَرْنَب",
      plainWord: "ارنب",
      syllables: ["أَرْ", "نَب"],
      meaning: "حيوان لطيف له أذنان طويلتان",
      illustrationKey: "rabbit",
      imageAlt: "رسم كرتوني لأرنب لطيف",
    },
    practiceWords: [
      { word: "أَسَد", plainWord: "اسد", syllables: ["أَ", "سَد"], meaning: "ملك الغابة" },
      { word: "أُمّ", plainWord: "ام", syllables: ["أُمّ"], meaning: "الأم الحنونة" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "رْنَب",
      targetForm: "أ",
      positionLabel: "أول الكلمة",
      fullWord: "أَرْنَب",
      distractors: ["ب", "د", "و"],
    },
    reading: {
      sentence: "قَفَزَ الأَرْنَبُ فِي الحَدِيقَةِ.",
      question: "أَيْنَ قَفَزَ الأَرْنَبُ؟",
      options: ["فِي الحَدِيقَةِ", "فِي البَحْرِ", "فِي السَّمَاءِ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "ba",
    order: 2,
    symbol: "ب",
    name: "الباء",
    base: "ب",
    connectsLeft: true,
    curriculumItemId: "u1-i8",
    similarGroupId: "ba-ta-tha",
    similarHint: "للباء نقطة واحدة في الأسفل، بينما التاء نقطتان في الأعلى والثاء ثلاث نقاط.",
    visualTip: "صحن جميل وتحته نقطة واحدة، ويمسك الحرف الذي بعده في أول ووسط الكلمة.",
    forms: ["ب", "بـ", "ـبـ", "ـب"],
    exampleWord: {
      word: "بَطَّة",
      plainWord: "بطة",
      syllables: ["بَطْ", "طَة"],
      meaning: "طائر يسبح في الماء",
      illustrationKey: "duck",
      imageAlt: "رسم كرتوني لبطة صفراء تسبح",
    },
    practiceWords: [
      { word: "بَيْت", plainWord: "بيت", syllables: ["بَيْ", "ت"], meaning: "مكان نعيش فيه" },
      { word: "بَاب", plainWord: "باب", syllables: ["بَا", "ب"], meaning: "مدخل الغرفة" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َيْت",
      targetForm: "بـ",
      positionLabel: "أول الكلمة",
      fullWord: "بَيْت",
      distractors: ["تـ", "ثـ", "نـ"],
    },
    reading: {
      sentence: "سَبَحَتِ البَطَّةُ فِي البِرْكَةِ.",
      question: "مَاذَا فَعَلَتِ البَطَّةُ؟",
      options: ["سَبَحَتْ فِي البِرْكَةِ", "نَامَتْ عَلَى الشَّجَرَةِ", "قَرَأَتْ كِتَابًا"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "ta",
    order: 3,
    symbol: "ت",
    name: "التاء",
    base: "ت",
    connectsLeft: true,
    curriculumItemId: "u4-i3",
    similarGroupId: "ba-ta-tha",
    similarHint: "التاء لها نقطتان في الأعلى، أما الباء فنقطتها تحت، والثاء لها ثلاث نقاط.",
    visualTip: "صحن مبتسم وفوقه نقطتان، وتظهر أحيانًا في آخر الكلمة كتاء مربوطة (ة / ـة).",
    forms: ["ت", "تـ", "ـتـ", "ـت"],
    exampleWord: {
      word: "تُفَّاحَة",
      plainWord: "تفاحة",
      syllables: ["تُفْ", "فَا", "حَة"],
      meaning: "فاكهة لذيذة حمراء أو خضراء",
      illustrationKey: "apple",
      imageAlt: "رسم كرتوني لتفاحة حمراء",
    },
    practiceWords: [
      { word: "تَمْر", plainWord: "تمر", syllables: ["تَمْ", "ر"], meaning: "ثمر النخيل" },
      { word: "تَاج", plainWord: "تاج", syllables: ["تَا", "ج"], meaning: "يوضع على الرأس" },
    ],
    missingChallenge: {
      prefix: "كِـ",
      suffix: "ـاب",
      targetForm: "ـتـ",
      positionLabel: "وسط الكلمة",
      fullWord: "كِتَاب",
      distractors: ["ـبـ", "ـثـ", "ـنـ"],
    },
    reading: {
      sentence: "أَكَلَتْ تَالَا تُفَّاحَةً حَمْرَاءَ.",
      question: "مَا لَوْنُ التُّفَّاحَةِ؟",
      options: ["زَرْقَاءُ", "حَمْرَاءُ", "بَنَفْسَجِيَّةٌ"],
      correctIndex: 1,
    },
  }),
  makeLetter({
    id: "tha",
    order: 4,
    symbol: "ث",
    name: "الثاء",
    base: "ث",
    connectsLeft: true,
    curriculumItemId: null,
    similarGroupId: "ba-ta-tha",
    similarHint: "الثاء لها ثلاث نقاط في الأعلى، ونخرج طرف اللسان قليلًا عند نطقها.",
    visualTip: "يشبه الباء والتاء في الشكل، لكنه يحمل ثلاث نقاط مثل قبعة صغيرة.",
    forms: ["ث", "ثـ", "ـثـ", "ـث"],
    exampleWord: {
      word: "ثَعْلَب",
      plainWord: "ثعلب",
      syllables: ["ثَعْ", "لَب"],
      meaning: "حيوان سريع وذكي",
      illustrationKey: "fox",
      imageAlt: "رسم كرتوني لثعلب برتقالي",
    },
    practiceWords: [
      { word: "ثَوْب", plainWord: "ثوب", syllables: ["ثَوْ", "ب"], meaning: "ملابس جميلة" },
      { word: "ثَلْج", plainWord: "ثلج", syllables: ["ثَلْ", "ج"], meaning: "أبيض وبارد" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َعْلَب",
      targetForm: "ثـ",
      positionLabel: "أول الكلمة",
      fullWord: "ثَعْلَب",
      distractors: ["تـ", "بـ", "شـ"],
    },
    reading: {
      sentence: "رَكَضَ الثَّعْلَبُ خَلْفَ التَّلِّ.",
      question: "مَنْ رَكَضَ خَلْفَ التَّلِّ؟",
      options: ["الثَّعْلَبُ", "السَّمَكَةُ", "العُصْفُورُ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "jim",
    order: 5,
    symbol: "ج",
    name: "الجيم",
    base: "ج",
    connectsLeft: true,
    curriculumItemId: "u4-i9",
    similarGroupId: "jim-ha-kha",
    similarHint: "الجيم نقطتها في بطنها (الوسط)، الحاء بلا نقاط، والخاء نقطتها في الأعلى.",
    visualTip: "عندما تتصل الجيم في أول أو وسط الكلمة تجلس على السطر وتحتها نقطتها.",
    forms: ["ج", "جـ", "ـجـ", "ـج"],
    exampleWord: {
      word: "جَمَل",
      plainWord: "جمل",
      syllables: ["جَ", "مَل"],
      meaning: "سفينة الصحراء",
      illustrationKey: "camel",
      imageAlt: "رسم كرتوني لجمل الصحراء",
    },
    practiceWords: [
      { word: "جَرَس", plainWord: "جرس", syllables: ["جَ", "رَس"], meaning: "يرن في المدرسة" },
      { word: "نَجْم", plainWord: "نجم", syllables: ["نَجْ", "م"], meaning: "يلمع في السماء" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َمَل",
      targetForm: "جـ",
      positionLabel: "أول الكلمة",
      fullWord: "جَمَل",
      distractors: ["حـ", "خـ", "عـ"],
    },
    reading: {
      sentence: "مَشَى الجَمَلُ عَلَى الرَّمْلِ الذَّهَبِيِّ.",
      question: "عَلَى مَاذَا مَشَى الجَمَلُ؟",
      options: ["عَلَى الثَّلْجِ", "عَلَى الرَّمْلِ", "عَلَى الغَيْمِ"],
      correctIndex: 1,
    },
  }),
  makeLetter({
    id: "ha",
    order: 6,
    symbol: "ح",
    name: "الحاء",
    base: "ح",
    connectsLeft: true,
    curriculumItemId: "u3-i8",
    similarGroupId: "jim-ha-kha",
    similarHint: "الحاء نظيفة بدون أي نقطة! تشبه الجيم والخاء في الرسم فقط.",
    visualTip: "نكتبها بقوس علوي ثم تنحني تحت السطر في آخر الكلمة، وبلا نقاط أبدًا.",
    forms: ["ح", "حـ", "ـحـ", "ـح"],
    exampleWord: {
      word: "حِصَان",
      plainWord: "حصان",
      syllables: ["حِ", "صَا", "ن"],
      meaning: "حيوان قوي وسريع",
      illustrationKey: "horse",
      imageAlt: "رسم كرتوني لحصان بني",
    },
    practiceWords: [
      { word: "حَلِيب", plainWord: "حليب", syllables: ["حَ", "لِي", "ب"], meaning: "شراب مفيد" },
      { word: "بَحْر", plainWord: "بحر", syllables: ["بَحْ", "ر"], meaning: "ماء واسع" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "ِصَان",
      targetForm: "حـ",
      positionLabel: "أول الكلمة",
      fullWord: "حِصَان",
      distractors: ["جـ", "خـ", "عـ"],
    },
    reading: {
      sentence: "شَرِبَ حَازِمٌ كُوبَ حَلِيبٍ دَافِئٍ.",
      question: "مَاذَا شَرِبَ حَازِمٌ؟",
      options: ["حَلِيبًا دَافِئًا", "عَصِيرَ لَيْمُونٍ", "مَاءً بَارِدًا"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "kha",
    order: 7,
    symbol: "خ",
    name: "الخاء",
    base: "خ",
    connectsLeft: true,
    curriculumItemId: null,
    similarGroupId: "jim-ha-kha",
    similarHint: "الخاء لها نقطة واحدة فوق رأسها، عكس الجيم التي نقطتها في الوسط.",
    visualTip: "نقطة الخاء تجلس فوقها دائمًا سواء كانت في أول الكلمة أو وسطها أو آخرها.",
    forms: ["خ", "خـ", "ـخـ", "ـخ"],
    exampleWord: {
      word: "خَرُوف",
      plainWord: "خروف",
      syllables: ["خَ", "رُو", "ف"],
      meaning: "حيوان أبيض ناعم الصوف",
      illustrationKey: "sheep",
      imageAlt: "رسم كرتوني لخروف أبيض",
    },
    practiceWords: [
      { word: "خُبْز", plainWord: "خبز", syllables: ["خُبْ", "ز"], meaning: "طعام نصنعه من القمح" },
      { word: "نَخْل", plainWord: "نخل", syllables: ["نَخْ", "ل"], meaning: "شجر التمر" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َرُوف",
      targetForm: "خـ",
      positionLabel: "أول الكلمة",
      fullWord: "خَرُوف",
      distractors: ["حـ", "جـ", "غـ"],
    },
    reading: {
      sentence: "أَكَلَ الخَرُوفُ العُشْبَ الأَخْضَرَ.",
      question: "مَاذَا أَكَلَ الخَرُوفُ؟",
      options: ["العُشْبَ الأَخْضَرَ", "الحِجَارَةَ", "الأَقْلَامَ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "dal",
    order: 8,
    symbol: "د",
    name: "الدال",
    base: "د",
    connectsLeft: false,
    curriculumItemId: "u2-i4",
    similarGroupId: "dal-dhal",
    similarHint: "الدال بدون نقطة، أما الذال فلها نقطة فوقها.",
    visualTip: "حرف لا يمسك ما بعده: يرحب بالحرف الذي قبله فقط مثل: يَد.",
    forms: ["د", "د", "ـد", "ـد"],
    exampleWord: {
      word: "دُبّ",
      plainWord: "دب",
      syllables: ["دُبّ"],
      meaning: "حيوان كبير يحب العسل",
      illustrationKey: "bear",
      imageAlt: "رسم كرتوني لدب لطيف",
    },
    practiceWords: [
      { word: "دَرْس", plainWord: "درس", syllables: ["دَرْ", "س"], meaning: "نتعلمه في المدرسة" },
      { word: "دَار", plainWord: "دار", syllables: ["دَا", "ر"], meaning: "بيت جميل" },
    ],
    missingChallenge: {
      prefix: "يَ",
      suffix: "",
      targetForm: "ـد",
      positionLabel: "آخر الكلمة",
      fullWord: "يَد",
      distractors: ["ـذ", "ـر", "ـز"],
    },
    reading: {
      sentence: "وَجَدَ الدُّبُّ عَسَلًا فِي الغَابَةِ.",
      question: "مَاذَا وَجَدَ الدُّبُّ؟",
      options: ["عَسَلًا", "سَمَكًا", "مِظَلَّةً"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "dhal",
    order: 9,
    symbol: "ذ",
    name: "الذال",
    base: "ذ",
    connectsLeft: false,
    curriculumItemId: null,
    similarGroupId: "dal-dhal",
    similarHint: "الذال تشبه الدال تمامًا لكن فوقها نقطة واحدة، ونخرج طرف اللسان عند نطقها.",
    visualTip: "الذال أيضًا لا تتصل بما بعدها أبدًا مثل: ذُرَة.",
    forms: ["ذ", "ذ", "ـذ", "ـذ"],
    exampleWord: {
      word: "ذُرَة",
      plainWord: "ذرة",
      syllables: ["ذُ", "رَة"],
      meaning: "نبات حبوبه صفراء حلوة",
      illustrationKey: "corn",
      imageAlt: "رسم كرتوني لكوز ذرة أصفر",
    },
    practiceWords: [
      { word: "ذَهَب", plainWord: "ذهب", syllables: ["ذَ", "هَب"], meaning: "معدن أصفر لامع" },
      { word: "لَذِيذ", plainWord: "لذيذ", syllables: ["لَ", "ذِي", "ذ"], meaning: "طعمه رائع" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "ُرَة",
      targetForm: "ذ",
      positionLabel: "أول الكلمة",
      fullWord: "ذُرَة",
      distractors: ["د", "ر", "ز"],
    },
    reading: {
      sentence: "شَوَى أَبِي كُوزَ ذُرَةٍ لَذِيذًا.",
      question: "مَنْ شَوَى الذُّرَةَ؟",
      options: ["أَبِي", "القِطُّ", "الأَرْنَبُ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "ra",
    order: 10,
    symbol: "ر",
    name: "الراء",
    base: "ر",
    connectsLeft: false,
    curriculumItemId: "u2-i7",
    similarGroupId: "ra-za",
    similarHint: "الراء تنزلق كالزحليقة وبلا نقطة، أما الزاي فعليها نقطة في الأعلى.",
    visualTip: "لا تتصل بما بعدها: تقف في الكلمة منحنية نحو الأسفل مثل: قَمَر.",
    forms: ["ر", "ر", "ـر", "ـر"],
    exampleWord: {
      word: "رُمَّان",
      plainWord: "رمان",
      syllables: ["رُمْ", "مَا", "ن"],
      meaning: "فاكهة فيها حبات حمراء",
      illustrationKey: "pomegranate",
      imageAlt: "رسم كرتوني لثمرة رمان",
    },
    practiceWords: [
      { word: "رَسْم", plainWord: "رسم", syllables: ["رَسْ", "م"], meaning: "لوحة بالألوان" },
      { word: "قَمَر", plainWord: "قمر", syllables: ["قَ", "مَر"], meaning: "ينير السماء ليلًا" },
    ],
    missingChallenge: {
      prefix: "قَـمَـ",
      suffix: "",
      targetForm: "ـر",
      positionLabel: "آخر الكلمة",
      fullWord: "قَمَر",
      distractors: ["ـز", "ـد", "ـذ"],
    },
    reading: {
      sentence: "رَسَمَ رَامِي قَمَرًا مُنِيرًا.",
      question: "مَاذَا رَسَمَ رَامِي؟",
      options: ["قَمَرًا مُنِيرًا", "سَيَّارَةً حَمْرَاءَ", "حِصَانًا"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "za",
    order: 11,
    symbol: "ز",
    name: "الزاي",
    base: "ز",
    connectsLeft: false,
    curriculumItemId: "u3-i9",
    similarGroupId: "ra-za",
    similarHint: "الزاي لها نقطة فوقها وصوتها يشبه طنين النحلة، عكس الراء التي بلا نقطة.",
    visualTip: "تنزلق مثل الراء ولا تمسك الحرف الذي بعدها مثل: زَرَافَة.",
    forms: ["ز", "ز", "ـز", "ـز"],
    exampleWord: {
      word: "زَرَافَة",
      plainWord: "زرافة",
      syllables: ["زَ", "رَا", "فَة"],
      meaning: "حيوان طويل العنق",
      illustrationKey: "giraffe",
      imageAlt: "رسم كرتوني لزرافة طويلة الرقبة",
    },
    practiceWords: [
      { word: "زَهْر", plainWord: "زهر", syllables: ["زَهْ", "ر"], meaning: "ورود ملونة" },
      { word: "مَوْز", plainWord: "موز", syllables: ["مَوْ", "ز"], meaning: "فاكهة صفراء" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َرَافَة",
      targetForm: "ز",
      positionLabel: "أول الكلمة",
      fullWord: "زَرَافَة",
      distractors: ["ر", "ذ", "د"],
    },
    reading: {
      sentence: "تَأْكُلُ الزَّرَافَةُ أَوْرَاقَ الشَّجَرِ العَالِي.",
      question: "لِمَاذَا تَصِلُ الزَّرَافَةُ إِلَى أَعْلَى الشَّجَرِ؟",
      options: ["لِأَنَّ رَقَبَتَهَا طَوِيلَةٌ", "لِأَنَّ لَهَا أَجْنِحَةً", "لِأَنَّهَا تَسْبَحُ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "sin",
    order: 12,
    symbol: "س",
    name: "السين",
    base: "س",
    connectsLeft: true,
    curriculumItemId: "u2-i8",
    similarGroupId: "sin-shin",
    similarHint: "السين لها ثلاث أسنان بدون أي نقاط، أما الشين فعليها ثلاث نقاط.",
    visualTip: "في أول ووسط الكلمة تجلس الأسنان الثلاث على السطر لتمسك ما بعدها.",
    forms: ["س", "سـ", "ـسـ", "ـس"],
    exampleWord: {
      word: "سَمَكَة",
      plainWord: "سمكة",
      syllables: ["سَ", "مَ", "كَة"],
      meaning: "تعيش وتسبح في الماء",
      illustrationKey: "fish",
      imageAlt: "رسم كرتوني لسمكة زرقاء",
    },
    practiceWords: [
      {
        word: "سَمَاء",
        plainWord: "سماء",
        syllables: ["سَ", "مَا", "ء"],
        meaning: "فوقنا باللون الأزرق",
      },
      { word: "دَرْس", plainWord: "درس", syllables: ["دَرْ", "س"], meaning: "درس ممتع" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َمَكَة",
      targetForm: "سـ",
      positionLabel: "أول الكلمة",
      fullWord: "سَمَكَة",
      distractors: ["شـ", "صـ", "ثـ"],
    },
    reading: {
      sentence: "تَسْبَحُ السَّمَكَةُ الصَّغِيرَةُ فِي البَحْرِ.",
      question: "أَيْنَ تَسْبَحُ السَّمَكَةُ؟",
      options: ["فِي البَحْرِ", "فِي الصَّحْرَاءِ", "فَوْقَ السَّطْحِ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "shin",
    order: 13,
    symbol: "ش",
    name: "الشين",
    base: "ش",
    connectsLeft: true,
    curriculumItemId: "u4-i5",
    similarGroupId: "sin-shin",
    similarHint: "الشين تشبه السين تمامًا لكن فوق أسنانها ثلاث نقاط مثل تاج.",
    visualTip: "تُكتب بثلاث أسنان ونقاطها الثلاث في الوسط فوق السن الثانية.",
    forms: ["ش", "شـ", "ـشـ", "ـش"],
    exampleWord: {
      word: "شَمْس",
      plainWord: "شمس",
      syllables: ["شَمْ", "س"],
      meaning: "تنير نهارنا وتدفئنا",
      illustrationKey: "sun",
      imageAlt: "رسم كرتوني لشمس مشرقة مبتسمة",
    },
    practiceWords: [
      { word: "شَجَر", plainWord: "شجر", syllables: ["شَ", "جَر"], meaning: "نباتات عالية خضراء" },
      { word: "عُشّ", plainWord: "عش", syllables: ["عُشّ"], meaning: "بيت العصفور" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َمْس",
      targetForm: "شـ",
      positionLabel: "أول الكلمة",
      fullWord: "شَمْس",
      distractors: ["سـ", "ثـ", "صـ"],
    },
    reading: {
      sentence: "أَشْرَقَتِ الشَّمْسُ الدَّافِئَةُ فِي الصَّبَاحِ.",
      question: "مَتَى أَشْرَقَتِ الشَّمْسُ؟",
      options: ["فِي الصَّبَاحِ", "فِي مُنْتَصَفِ اللَّيْلِ", "تَحْتَ المَاءِ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "sad",
    order: 14,
    symbol: "ص",
    name: "الصاد",
    base: "ص",
    connectsLeft: true,
    curriculumItemId: "u3-i4",
    similarGroupId: "sad-dad",
    similarHint: "الصاد بدون نقطة، أما الضاد فلها نقطة واحدة فوقها.",
    visualTip: "لها حلقة مغلقة وسن صغيرة بعدها ثم طبق عميق في آخر الكلمة.",
    forms: ["ص", "صـ", "ـصـ", "ـص"],
    exampleWord: {
      word: "صَقْر",
      plainWord: "صقر",
      syllables: ["صَقْ", "ر"],
      meaning: "طائر قوي يحلق عاليًا",
      illustrationKey: "falcon",
      imageAlt: "رسم كرتوني لصقر يحلق",
    },
    practiceWords: [
      { word: "صَبَاح", plainWord: "صباح", syllables: ["صَ", "بَا", "ح"], meaning: "بداية اليوم" },
      { word: "قَفَص", plainWord: "قفص", syllables: ["قَ", "فَ", "ص"], meaning: "مكان صغير" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َقْر",
      targetForm: "صـ",
      positionLabel: "أول الكلمة",
      fullWord: "صَقْر",
      distractors: ["ضـ", "طـ", "سـ"],
    },
    reading: {
      sentence: "حَلَّقَ الصَّقْرُ عَالِيًا فَوْقَ الجِبَالِ.",
      question: "أَيْنَ حَلَّقَ الصَّقْرُ؟",
      options: ["فَوْقَ الجِبَالِ", "دَاخِلَ البَيْتِ", "فِي الحَقِيبَةِ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "dad",
    order: 15,
    symbol: "ض",
    name: "الضاد",
    base: "ض",
    connectsLeft: true,
    curriculumItemId: "u5-i3",
    similarGroupId: "sad-dad",
    similarHint: "الضاد فوقها نقطة واحدة فوق الحلقة، ولغتنا تُسمى لغة الضاد!",
    visualTip: "نكتبها مثل الصاد تمامًا ولا ننسى السن الصغيرة بعد الحلقة والنقطة فوقها.",
    forms: ["ض", "ضـ", "ـضـ", "ـض"],
    exampleWord: {
      word: "ضِفْدَع",
      plainWord: "ضفدع",
      syllables: ["ضِفْ", "دَع"],
      meaning: "حيوان أخضر يقفز قرب الماء",
      illustrationKey: "frog",
      imageAlt: "رسم كرتوني لضفدع أخضر مبتسم",
    },
    practiceWords: [
      { word: "ضَوْء", plainWord: "ضوء", syllables: ["ضَوْ", "ء"], meaning: "نور ساطع" },
      { word: "أَرْض", plainWord: "ارض", syllables: ["أَرْ", "ض"], meaning: "الكوكب الذي نعيش عليه" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "ِفْدَع",
      targetForm: "ضـ",
      positionLabel: "أول الكلمة",
      fullWord: "ضِفْدَع",
      distractors: ["صـ", "طـ", "ظـ"],
    },
    reading: {
      sentence: "قَفَزَ الضِّفْدَعُ الأَخْضَرُ عَلَى وَرَقَةِ المَاءِ.",
      question: "مَا لَوْنُ الضِّفْدَعِ؟",
      options: ["أَخْضَرُ", "بُنِّيٌّ", "رَمَادِيٌّ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "ta_emph",
    order: 16,
    symbol: "ط",
    name: "الطاء",
    base: "ط",
    connectsLeft: true,
    curriculumItemId: "u4-i8",
    similarGroupId: "ta-za",
    similarHint: "الطاء بدون نقطة، بينما الظاء فوقها نقطة واحدة.",
    visualTip: "حرف ثابت الشكل تقريبًا: حلقة وعصا عمودية فوقها، ويتصل بما بعده.",
    forms: ["ط", "طـ", "ـطـ", "ـط"],
    exampleWord: {
      word: "طَائِرَة",
      plainWord: "طائرة",
      syllables: ["طَا", "ئِ", "رَة"],
      meaning: "تطير بين الغيوم",
      illustrationKey: "plane",
      imageAlt: "رسم كرتوني لطائرة ملونة",
    },
    practiceWords: [
      { word: "طِفْل", plainWord: "طفل", syllables: ["طِفْ", "ل"], meaning: "ولد أو بنت" },
      { word: "قِطّ", plainWord: "قط", syllables: ["قِطّ"], meaning: "حيوان أليف لطيف" },
    ],
    missingChallenge: {
      prefix: "قِـ",
      suffix: "",
      targetForm: "ـط",
      positionLabel: "آخر الكلمة",
      fullWord: "قِط",
      distractors: ["ـظ", "ـص", "ـض"],
    },
    reading: {
      sentence: "طَارَتِ الطَّائِرَةُ بَيْنَ الغُيُومِ البَيْضَاءِ.",
      question: "أَيْنَ طَارَتِ الطَّائِرَةُ؟",
      options: ["بَيْنَ الغُيُومِ", "تَحْتَ الأَرْضِ", "فِي النَّهْرِ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "za_emph",
    order: 17,
    symbol: "ظ",
    name: "الظاء",
    base: "ظ",
    connectsLeft: true,
    curriculumItemId: null,
    similarGroupId: "ta-za",
    similarHint: "الظاء تشبه الطاء لكن فوقها نقطة بجانب العصا، ونخرج طرف اللسان عند نطقها.",
    visualTip: "شكلها أنيق ومتصل دائمًا في كل المواضع مع نقطة فوقها.",
    forms: ["ظ", "ظـ", "ـظـ", "ـظ"],
    exampleWord: {
      word: "ظَرْف",
      plainWord: "ظرف",
      syllables: ["ظَرْ", "ف"],
      meaning: "نضع بداخله الرسالة",
      illustrationKey: "envelope",
      imageAlt: "رسم كرتوني لظرف رسالة",
    },
    practiceWords: [
      { word: "ظِلّ", plainWord: "ظل", syllables: ["ظِلّ"], meaning: "يتكون في الشمس" },
      { word: "نَظِيف", plainWord: "نظيف", syllables: ["نَ", "ظِي", "ف"], meaning: "مرتب وطاهر" },
    ],
    missingChallenge: {
      prefix: "نَـ",
      suffix: "ـيف",
      targetForm: "ـظـ",
      positionLabel: "وسط الكلمة",
      fullWord: "نَظِيف",
      distractors: ["ـطـ", "ـضـ", "ـذ"],
    },
    reading: {
      sentence: "وَضَعَتْ نُورُ الرِّسَالَةَ فِي الظَّرْفِ.",
      question: "مَاذَا وَضَعَتْ نُورُ فِي الظَّرْفِ؟",
      options: ["الرِّسَالَةَ", "التُّفَّاحَةَ", "الحِذَاءَ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "ayn",
    order: 18,
    symbol: "ع",
    name: "العين",
    base: "ع",
    connectsLeft: true,
    curriculumItemId: "u5-i4",
    similarGroupId: "ayn-ghayn",
    similarHint: "العين بدون نقطة، أما الغين فلها نقطة فوقها.",
    visualTip: "تُفتح في أول الكلمة (عـ) وتُغلق على شكل مثلث جميل في وسط وآخر الكلمة (ـعـ / ـع).",
    forms: ["ع", "عـ", "ـعـ", "ـع"],
    exampleWord: {
      word: "عِنَب",
      plainWord: "عنب",
      syllables: ["عِ", "نَب"],
      meaning: "فاكهة في عناقيد حلوة",
      illustrationKey: "grapes",
      imageAlt: "رسم كرتوني لعنقود عنب بنفسجي",
    },
    practiceWords: [
      { word: "عَلَم", plainWord: "علم", syllables: ["عَ", "لَم"], meaning: "يرفرف عاليًا" },
      { word: "شَمْع", plainWord: "شمع", syllables: ["شَمْ", "ع"], meaning: "يضيء" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "ِنَب",
      targetForm: "عـ",
      positionLabel: "أول الكلمة",
      fullWord: "عِنَب",
      distractors: ["غـ", "حـ", "خـ"],
    },
    reading: {
      sentence: "غَسَلَ عُمَرُ عُنْقُودَ العِنَبِ قَبْلَ أَكْلِهِ.",
      question: "مَاذَا فَعَلَ عُمَرُ قَبْلَ أَكْلِ العِنَبِ؟",
      options: ["غَسَلَهُ جَيِّدًا", "رَمَاهُ بَعِيدًا", "لَوَّنَهُ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "ghayn",
    order: 19,
    symbol: "غ",
    name: "الغين",
    base: "غ",
    connectsLeft: true,
    curriculumItemId: null,
    similarGroupId: "ayn-ghayn",
    similarHint: "الغين مثل العين تمامًا في الشكل وتعلوها نقطة واحدة.",
    visualTip: "مثل العين: مفتوحة أول الكلمة ومغلقة في وسطها وآخرها مع نقطة فوق الرأس.",
    forms: ["غ", "غـ", "ـغـ", "ـغ"],
    exampleWord: {
      word: "غَزَال",
      plainWord: "غزال",
      syllables: ["غَ", "زَا", "ل"],
      meaning: "حيوان رشيق وسريع",
      illustrationKey: "gazelle",
      imageAlt: "رسم كرتوني لغزال رشيق",
    },
    practiceWords: [
      { word: "غَيْم", plainWord: "غيم", syllables: ["غَيْ", "م"], meaning: "يمطر علينا" },
      { word: "صَغِير", plainWord: "صغير", syllables: ["صَ", "غِي", "ر"], meaning: "حجمه لطيف" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َزَال",
      targetForm: "غـ",
      positionLabel: "أول الكلمة",
      fullWord: "غَزَال",
      distractors: ["عـ", "خـ", "فـ"],
    },
    reading: {
      sentence: "جَرَى الغَزَالُ السَّرِيعُ فِي الحَقْلِ.",
      question: "كَيفَ كَانَ الغَزَالُ؟",
      options: ["سَرِيعًا", "نَائِمًا", "بَطِيئًا"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "fa",
    order: 20,
    symbol: "ف",
    name: "الفاء",
    base: "ف",
    connectsLeft: true,
    curriculumItemId: "u3-i3",
    similarGroupId: "fa-qaf",
    similarHint: "الفاء لها نقطة واحدة فوق رأسها وصحنها ممدود على السطر.",
    visualTip: "تستقر على السطر في كل أشكالها ولها رقبة قصيرة ونقطة واحدة.",
    forms: ["ف", "فـ", "ـفـ", "ـف"],
    exampleWord: {
      word: "فَرَاشَة",
      plainWord: "فراشة",
      syllables: ["فَ", "رَا", "شَة"],
      meaning: "حشرة بأجنحة ملونة",
      illustrationKey: "butterfly",
      imageAlt: "رسم كرتوني لفراشة ملونة",
    },
    practiceWords: [
      { word: "فِيل", plainWord: "فيل", syllables: ["فِي", "ل"], meaning: "حيوان له خرطوم" },
      { word: "خَرُوف", plainWord: "خروف", syllables: ["خَ", "رُو", "ف"], meaning: "صوفه أبيض" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َرَاشَة",
      targetForm: "فـ",
      positionLabel: "أول الكلمة",
      fullWord: "فَرَاشَة",
      distractors: ["قـ", "غـ", "بـ"],
    },
    reading: {
      sentence: "حَطَّتِ الفَرَاشَةُ المُلَوَّنَةُ عَلَى الزَّهْرَةِ.",
      question: "أَيْنَ حَطَّتِ الفَرَاشَةُ؟",
      options: ["عَلَى الزَّهْرَةِ", "فِي السَّيَّارَةِ", "تَحْتَ الكُرْسِيِّ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "qaf",
    order: 21,
    symbol: "ق",
    name: "القاف",
    base: "ق",
    connectsLeft: true,
    curriculumItemId: "u3-i5",
    similarGroupId: "fa-qaf",
    similarHint: "القاف لها نقطتان فوقها، وينزل صحنها قليلًا تحت السطر في آخر الكلمة.",
    visualTip: "تشبه الفاء في أول ووسط الكلمة، وتختلف بعدد النقاط (نقطتان) وعمق آخرها.",
    forms: ["ق", "قـ", "ـقـ", "ـق"],
    exampleWord: {
      word: "قَلَم",
      plainWord: "قلم",
      syllables: ["قَ", "لَم"],
      meaning: "نكتب ونرسم به",
      illustrationKey: "pen",
      imageAlt: "رسم كرتوني لقلم ملون",
    },
    practiceWords: [
      { word: "قَمَر", plainWord: "قمر", syllables: ["قَ", "مَر"], meaning: "يضيء الليل" },
      { word: "حَقْل", plainWord: "حقل", syllables: ["حَقْ", "ل"], meaning: "أرض مزروعة" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َلَم",
      targetForm: "قـ",
      positionLabel: "أول الكلمة",
      fullWord: "قَلَم",
      distractors: ["فـ", "كـ", "تـ"],
    },
    reading: {
      sentence: "كَتَبَ قَيْسٌ اسْمَهُ بِالقَلَمِ الأَزْرَقِ.",
      question: "بِمَاذَا كَتَبَ قَيْسٌ اسْمَهُ؟",
      options: ["بِالقَلَمِ الأَزْرَقِ", "بِالمِلْعَقَةِ", "بِالمِفْتَاحِ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "kaf",
    order: 22,
    symbol: "ك",
    name: "الكاف",
    base: "ك",
    connectsLeft: true,
    curriculumItemId: "u5-i5",
    similarGroupId: "kaf-lam",
    similarHint:
      "الكاف يتغير شكلها في أول ووسط الكلمة (كـ / ـكـ)، وفي آخرها تشبه عصا داخلها همزة صغيرة.",
    visualTip: "انتبه! الشكل المائل (كـ) يأتي في الأول والوسط، والشكل القائم (ك) في الآخر.",
    forms: ["ك", "كـ", "ـكـ", "ـك"],
    exampleWord: {
      word: "كِتَاب",
      plainWord: "كتاب",
      syllables: ["كِ", "تَا", "ب"],
      meaning: "نقرأ فيه القصص والدروس",
      illustrationKey: "book",
      imageAlt: "رسم كرتوني لكتاب مفتوح",
    },
    practiceWords: [
      { word: "كُرَة", plainWord: "كرة", syllables: ["كُ", "رَة"], meaning: "نلعب بها" },
      { word: "سَمَك", plainWord: "سمك", syllables: ["سَ", "مَك"], meaning: "يعيش في البحر" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "ِتَاب",
      targetForm: "كـ",
      positionLabel: "أول الكلمة",
      fullWord: "كِتَاب",
      distractors: ["لـ", "قـ", "فـ"],
    },
    reading: {
      sentence: "فَتَحَتْ لَيْلَى كِتَابًا جَمِيلًا عَنِ الحَيَوَانَاتِ.",
      question: "عَمَّا يَتَحَدَّثُ الكِتَابُ؟",
      options: ["عَنِ الحَيَوَانَاتِ", "عَنِ السُّفُنِ", "عَنِ المَطْبَخِ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "lam",
    order: 23,
    symbol: "ل",
    name: "اللام",
    base: "ل",
    connectsLeft: true,
    curriculumItemId: "u2-i3",
    similarGroupId: "kaf-lam",
    similarHint: "اللام خط مستقيم طويل يمسك ما بعده، بخلاف الألف التي لا تمسك ما بعدها.",
    visualTip: "إذا مسكت الحرف الذي بعدها فهي لام (لـ)، وإذا لم تمسكه فهي ألف (ا).",
    forms: ["ل", "لـ", "ـلـ", "ـل"],
    exampleWord: {
      word: "لَيْمُون",
      plainWord: "ليمون",
      syllables: ["لَيْ", "مُو", "ن"],
      meaning: "ثمرة صفراء منعشة",
      illustrationKey: "lemon",
      imageAlt: "رسم كرتوني لثمرة ليمون صفراء",
    },
    practiceWords: [
      { word: "لَعِب", plainWord: "لعب", syllables: ["لَ", "عِب"], meaning: "مرح ونشاط" },
      { word: "عَسَل", plainWord: "عسل", syllables: ["عَ", "سَل"], meaning: "تصنعه النحلة" },
    ],
    missingChallenge: {
      prefix: "قَـ",
      suffix: "ـم",
      targetForm: "ـلـ",
      positionLabel: "وسط الكلمة",
      fullWord: "قَلَم",
      distractors: ["ـا", "ـكـ", "ـمـ"],
    },
    reading: {
      sentence: "عَصَرَتْ أُمِّي لَيْمُونًا طَازَجًا.",
      question: "مَاذَا عَصَرَتْ أُمِّي؟",
      options: ["لَيْمُونًا طَازَجًا", "خُبْزًا", "وَرَقًا"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "mim",
    order: 24,
    symbol: "م",
    name: "الميم",
    base: "م",
    connectsLeft: true,
    curriculumItemId: "u1-i9",
    similarGroupId: "mim-nun-ha",
    similarHint: "الميم دائرة صغيرة على السطر وبدون نقاط، وينزل ذيلها في آخر الكلمة.",
    visualTip: "تُغلق الدائرة وتُمد ذراعها لتمسك الحرف التالي في أول الكلمة ووسطها.",
    forms: ["م", "مـ", "ـمـ", "ـم"],
    exampleWord: {
      word: "مَوْز",
      plainWord: "موز",
      syllables: ["مَوْ", "ز"],
      meaning: "فاكهة صفراء حلوة",
      illustrationKey: "banana",
      imageAlt: "رسم كرتوني لثمرة موز صفراء",
    },
    practiceWords: [
      { word: "مَاء", plainWord: "ماء", syllables: ["مَا", "ء"], meaning: "نشربه لنرتوي" },
      { word: "قَلَم", plainWord: "قلم", syllables: ["قَ", "لَم"], meaning: "نكتب به" },
    ],
    missingChallenge: {
      prefix: "قَـلَـ",
      suffix: "",
      targetForm: "ـم",
      positionLabel: "آخر الكلمة",
      fullWord: "قَلَم",
      distractors: ["ـن", "ـه", "ـب"],
    },
    reading: {
      sentence: "أَحْضَرَتْ مَرْيَمُ سَلَّةَ مَوْزٍ أَصْفَرَ.",
      question: "مَا لَوْنُ المَوْزِ؟",
      options: ["أَصْفَرُ", "أَزْرَقُ", "أَسْوَدُ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "nun",
    order: 25,
    symbol: "ن",
    name: "النون",
    base: "ن",
    connectsLeft: true,
    curriculumItemId: "u2-i5",
    similarGroupId: "mim-nun-ha",
    similarHint: "النون نقطتها فوقها (واحدة)، بينما الباء نقطتها تحتها!",
    visualTip: "صحن عميق ينزل عن السطر في آخر الكلمة، وبداخله نقطة مثل اللؤلؤة.",
    forms: ["ن", "نـ", "ـنـ", "ـن"],
    exampleWord: {
      word: "نَحْلَة",
      plainWord: "نحلة",
      syllables: ["نَحْ", "لَة"],
      meaning: "حشرة نشيطة تصنع العسل",
      illustrationKey: "bee",
      imageAlt: "رسم كرتوني لنحلة صغيرة",
    },
    practiceWords: [
      { word: "نُور", plainWord: "نور", syllables: ["نُو", "ر"], meaning: "ضياء وإشراق" },
      { word: "لَوْن", plainWord: "لون", syllables: ["لَوْ", "ن"], meaning: "أحمر أو أصفر أو بنفسجي" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َحْلَة",
      targetForm: "نـ",
      positionLabel: "أول الكلمة",
      fullWord: "نَحْلَة",
      distractors: ["بـ", "تـ", "يـ"],
    },
    reading: {
      sentence: "تَصْنَعُ النَّحْلَةُ العَسَلَ الصَّافِيَ.",
      question: "مَاذَا تَصْنَعُ النَّحْلَةُ؟",
      options: ["العَسَلَ الصَّافِيَ", "الثَّلْجَ", "الزُّجَاجَ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "ha_soft",
    order: 26,
    symbol: "ه",
    name: "الهاء",
    base: "ه",
    connectsLeft: true,
    curriculumItemId: null,
    similarGroupId: "mim-nun-ha",
    similarHint: "الهاء بدون نقاط أبدًا، حتى في آخر الكلمة (ه / ـه) عكس التاء المربوطة (ة / ـة).",
    visualTip: "في وسط الكلمة تبدو مثل فيونكة جميلة (ـهـ)، وفي أولها حلقتان.",
    forms: ["ه", "هـ", "ـهـ", "ـه"],
    exampleWord: {
      word: "هِلَال",
      plainWord: "هلال",
      syllables: ["هِ", "لَا", "ل"],
      meaning: "القمر في أول الشهر",
      illustrationKey: "crescent",
      imageAlt: "رسم كرتوني لهلال ذهبي في السماء",
    },
    practiceWords: [
      { word: "هَدِيَّة", plainWord: "هدية", syllables: ["هَ", "دِيْ", "يَة"], meaning: "تُدخل السرور" },
      { word: "وَجْه", plainWord: "وجه", syllables: ["وَجْ", "ه"], meaning: "وجه مبتسم" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "ِلَال",
      targetForm: "هـ",
      positionLabel: "أول الكلمة",
      fullWord: "هِلَال",
      distractors: ["مـ", "عـ", "حـ"],
    },
    reading: {
      sentence: "شَاهَدَ هَاشِمٌ الهِلَالَ اللامِعَ فِي السَّمَاءِ.",
      question: "مَاذَا شَاهَدَ هَاشِمٌ؟",
      options: ["الهِلَالَ اللامِعَ", "القِطَارَ", "المَرْكَبَ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "waw",
    order: 27,
    symbol: "و",
    name: "الواو",
    base: "و",
    connectsLeft: false,
    curriculumItemId: "u5-i7",
    similarGroupId: "alef-waw-ya",
    similarHint: "الواو لها رأس مستدير وذيل ينزل تحت السطر، ولا تمسك ما بعدها.",
    visualTip: "تأتي كحرف أصلي مثل (وَرْدَة) وكحرف مد طويل بالضم مثل (تُوت).",
    forms: ["و", "و", "ـو", "ـو"],
    exampleWord: {
      word: "وَرْدَة",
      plainWord: "وردة",
      syllables: ["وَرْ", "دَة"],
      meaning: "زهرة عطرة جميلة",
      illustrationKey: "flower",
      imageAlt: "رسم كرتوني لوردة بنفسجية جميلة",
    },
    practiceWords: [
      { word: "وَلَد", plainWord: "ولد", syllables: ["وَ", "لَد"], meaning: "طفل مجتهد" },
      { word: "لَوْز", plainWord: "لوز", syllables: ["لَوْ", "ز"], meaning: "مكسرات لذيذة" },
    ],
    missingChallenge: {
      prefix: "",
      suffix: "َرْدَة",
      targetForm: "و",
      positionLabel: "أول الكلمة",
      fullWord: "وَرْدَة",
      distractors: ["ر", "د", "ف"],
    },
    reading: {
      sentence: "سَقَى وَسِيمٌ وَرْدَةَ الحَدِيقَةِ.",
      question: "مَاذَا سَقَى وَسِيمٌ؟",
      options: ["وَرْدَةَ الحَدِيقَةِ", "المِنْضَدَةَ", "الكِتَابَ"],
      correctIndex: 0,
    },
  }),
  makeLetter({
    id: "ya",
    order: 28,
    symbol: "ي",
    name: "الياء",
    base: "ي",
    connectsLeft: true,
    curriculumItemId: "u5-i8",
    similarGroupId: "alef-waw-ya",
    similarHint: "الياء تحتها نقطتان، وفي أول ووسط الكلمة تجلس على السطر (يـ / ـيـ).",
    visualTip: "تُسمع كحرف مثل (يَد)، أو كحرف مد طويل بالكسر مثل (بَيْت / فِيل).",
    forms: ["ي", "يـ", "ـيـ", "ـي"],
    exampleWord: {
      word: "يَد",
      plainWord: "يد",
      syllables: ["يَ", "د"],
      meaning: "نكتب ونرسم ونساعد بها",
      illustrationKey: "hand",
      imageAlt: "رسم كرتوني ليد تلوح بالتحية",
    },
    practiceWords: [
      { word: "بَيْت", plainWord: "بيت", syllables: ["بَيْ", "ت"], meaning: "منزل الأسرة" },
      { word: "كُرْسِيّ", plainWord: "كرسي", syllables: ["كُرْ", "سِيّ"], meaning: "نجلس عليه" },
    ],
    missingChallenge: {
      prefix: "بَـ",
      suffix: "ـت",
      targetForm: "ـيـ",
      positionLabel: "وسط الكلمة",
      fullWord: "بَيْت",
      distractors: ["ـبـ", "ـنـ", "ـتـ"],
    },
    reading: {
      sentence: "غَسَلَتْ يَاسَمِينُ يَدَيْهَا بِالمَاءِ وَالصَّابُونِ.",
      question: "بِمَاذَا غَسَلَتْ يَاسَمِينُ يَدَيْهَا؟",
      options: ["بِالمَاءِ وَالصَّابُونِ", "بِالرَّمْلِ", "بِالأَلْوَانِ"],
      correctIndex: 0,
    },
  }),
];

export const LETTER_BY_ID: Readonly<Record<string, ArabicLetterData>> = Object.fromEntries(
  ARABIC_LETTERS.map((l) => [l.id, l]),
);

const ALIAS_SYMBOLS: Readonly<Record<string, string>> = {
  ا: "alef",
  أ: "alef",
  إ: "alef",
  آ: "alef",
  ى: "alef",
  ة: "ta",
};

export function findArabicLetter(query: string): ArabicLetterData | undefined {
  const trimmed = query.trim();
  if (!trimmed) return undefined;
  const directId = LETTER_BY_ID[trimmed];
  if (directId) return directId;

  const aliasId = ALIAS_SYMBOLS[trimmed];
  if (aliasId && LETTER_BY_ID[aliasId]) return LETTER_BY_ID[aliasId];

  return ARABIC_LETTERS.find(
    (item) =>
      item.symbol === trimmed ||
      item.name === trimmed ||
      item.name.replace(/^ال/, "") === trimmed.replace(/^ال/, ""),
  );
}

export function getSimilarLettersFor(letterId: string): ArabicLetterData[] {
  const target = LETTER_BY_ID[letterId];
  if (!target) return [];
  return ARABIC_LETTERS.filter((item) => item.similarGroupId === target.similarGroupId);
}

export interface LetterMiniQuizItem {
  id: string;
  prompt: string;
  speakText: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export function buildLetterQuizItems(letterId: string): LetterMiniQuizItem[] {
  const letter = LETTER_BY_ID[letterId] ?? ARABIC_LETTERS[0]!;
  const sameGroup = getSimilarLettersFor(letter.id).filter((l) => l.id !== letter.id);
  const backup = ARABIC_LETTERS.filter((l) => l.id !== letter.id).slice(0, 3);
  const distractors = [...sameGroup, ...backup].slice(0, 2);

  return [
    {
      id: `${letter.id}-q1`,
      prompt: `ما شكل حرف (${letter.name}) في أول الكلمة؟`,
      speakText: `ما شكل حرف ${letter.name} في أول الكلمة؟`,
      options: [
        letter.forms.initial,
        distractors[0]?.forms.initial ?? "سـ",
        distractors[1]?.forms.initial ?? "قـ",
      ],
      correctIndex: 0,
      explanation: `في أول الكلمة يُكتب هكذا: ${letter.forms.initial}`,
    },
    {
      id: `${letter.id}-q2`,
      prompt: `أي مقطع يمثّل حرف (${letter.name}) بالمد بالألف؟`,
      speakText: `أي مقطع يمثل حرف ${letter.name} بالمد بالألف؟`,
      options: [letter.harakat.kasra, letter.madd.alif, letter.harakat.sukun],
      correctIndex: 1,
      explanation: `المد بالألف يطيل الفتحة فنقرأه: ${letter.madd.alif}`,
    },
    {
      id: `${letter.id}-q3`,
      prompt: `في كلمة «${letter.exampleWord.word}»، كم مقطعًا صوتيًا فيها؟`,
      speakText: `في كلمة ${letter.exampleWord.word}، كم مقطعًا صوتيًا فيها؟`,
      options: [
        `${letter.exampleWord.syllables.length === 1 ? "١" : letter.exampleWord.syllables.length === 2 ? "٢" : "٣"} (${letter.exampleWord.syllables.join(" / ")})`,
        "٥ مقاطع",
        "٦ مقاطع",
      ],
      correctIndex: 0,
      explanation: `تحليل الكلمة: ${letter.exampleWord.syllables.join(" + ")}`,
    },
  ];
}
