import type { Interest, MaterialKey, Occasion, SafetyWarning, SettingOfUse, Skill } from "@toyverse/shared";

/**
 * The demonstration catalogue: one product for each original toy of the 3D library (scenery such
 * as clouds and trees is left out). Prices are in shekels including VAT. Every text is original.
 */
export interface SeedToy {
  toy: string;
  category: string;
  price: number;
  compareAt?: number;
  ageMin: number;
  ageMax?: number;
  interests: Interest[];
  skills: Skill[];
  setting: SettingOfUse;
  occasions: Occasion[];
  safety?: SafetyWarning[];
  materials: MaterialKey[];
  /** English, Arabic, Hebrew. */
  short: [string, string, string];
  pieces?: number;
  featured?: boolean;
  isNew?: boolean;
  tags?: string[];
}

export const SEED_TOYS: SeedToy[] = [
  // ── Dinosaurs & Animals ──
  { toy: "teddy-bear", category: "dinosaurs", price: 89.9, ageMin: 0, interests: ["animals"], skills: ["sensory", "imagination"], setting: "indoor", occasions: ["newborn", "birthday", "just-because"], materials: ["plush", "cotton"], short: ["A huggable bear with stitched eyes and a satin bow, soft enough for the first cuddle.", "دبّ ناعم للاحتضان بعيون مطرّزة وفيونكة من الساتان، مناسب لأول عناق.", "דובי רך לחיבוק עם עיניים רקומות ופפיון סאטן, מושלם לחיבוק הראשון."], featured: true, tags: ["bear", "plush", "دب", "דובי"] },
  { toy: "bunny-plush", category: "dinosaurs", price: 69.9, ageMin: 0, interests: ["animals"], skills: ["sensory"], setting: "indoor", occasions: ["newborn", "holiday"], materials: ["plush"], short: ["Long floppy ears and a velvety nose: a bedtime friend for little ones.", "أذنان طويلتان متدلّيتان وأنف مخملي: صديق وقت النوم للصغار.", "אוזניים ארוכות ושמוטות ואף קטיפתי: חבר לשעת השינה."], tags: ["rabbit", "أرنب", "ארנב"] },
  { toy: "rubber-duck", category: "dinosaurs", price: 24.9, ageMin: 6, interests: ["animals", "nature"], skills: ["sensory"], setting: "both", occasions: ["newborn", "reward", "just-because"], materials: ["rubber"], short: ["A squeaky bath-time duck made of natural rubber that floats upright.", "بطة للاستحمام تصفر، مصنوعة من المطاط الطبيعي وتطفو مستقيمة.", "ברווז אמבטיה מצפצף מגומי טבעי שצף זקוף."], tags: ["bath", "duck", "بطة", "ברווז"] },
  { toy: "pull-elephant", category: "baby", price: 79.9, ageMin: 12, ageMax: 48, interests: ["animals"], skills: ["gross-motor"], setting: "indoor", occasions: ["birthday", "newborn"], safety: ["cords"], materials: ["wood"], short: ["A wooden elephant on wheels that nods its trunk as toddlers pull it along.", "فيل خشبي على عجلات يهزّ خرطومه عندما يسحبه الصغار.", "פיל עץ על גלגלים שמנענע את החדק כשהפעוט מושך אותו."], tags: ["pull along", "فيل", "פיל"] },
  { toy: "dino-rex", category: "dinosaurs", price: 64.9, compareAt: 79.9, ageMin: 36, interests: ["dinosaurs", "animals"], skills: ["imagination"], setting: "both", occasions: ["birthday", "reward"], materials: ["plastic"], short: ["A chunky T-rex with a wide grin and poseable jaw, ready to stomp.", "تيرانوصور ممتلئ بابتسامة عريضة وفكّ متحرك، جاهز للزئير.", "טי-רקס עבה עם חיוך רחב ולסת זזה, מוכן לרקוע."], featured: true, tags: ["t-rex", "ديناصور", "דינוזאור"] },
  { toy: "dino-longneck", category: "dinosaurs", price: 64.9, ageMin: 36, interests: ["dinosaurs", "nature"], skills: ["imagination"], setting: "both", occasions: ["birthday"], materials: ["plastic"], short: ["A gentle long-neck dinosaur that reaches the tallest trees in the jungle.", "ديناصور طويل العنق ولطيف يصل إلى أعلى أشجار الغابة.", "דינוזאור ארך-צוואר עדין שמגיע לעצים הגבוהים בג'ונגל."], tags: ["brachiosaurus", "ديناصور", "דינוזאור"] },
  { toy: "dino-tri", category: "dinosaurs", price: 59.9, ageMin: 36, interests: ["dinosaurs"], skills: ["imagination"], setting: "both", occasions: ["birthday", "reward"], materials: ["recycled-plastic"], short: ["Three horns, one frill and lots of personality, in recycled plastic.", "ثلاثة قرون وطوق واحد وشخصية كبيرة، من بلاستيك معاد تدويره.", "שלוש קרניים, צווארון אחד והמון אופי, מפלסטיק ממוחזר."], isNew: true, tags: ["triceratops", "ديناصور", "דינוזאור"] },

  // ── Dolls & Dollhouses ──
  { toy: "rag-doll", category: "dolls", price: 74.9, ageMin: 12, interests: ["dolls", "pretend"], skills: ["social", "imagination", "language"], setting: "indoor", occasions: ["birthday", "holiday"], materials: ["cotton"], short: ["A cloth doll with yarn hair and a reversible apron, sewn to be loved for years.", "دمية قماشية بشعر من الصوف ومريلة بوجهين، مخيطة لتُحب لسنوات.", "בובת בד עם שיער צמר וסינר דו-צדדי, תפורה כדי שיאהבו אותה שנים."], featured: true, tags: ["doll", "دمية", "בובה"] },
  { toy: "dollhouse", category: "dolls", price: 449, compareAt: 529, ageMin: 36, interests: ["dolls", "pretend", "building"], skills: ["imagination", "social", "fine-motor"], setting: "indoor", occasions: ["birthday", "holiday"], safety: ["small-parts"], materials: ["wood"], short: ["A two-storey wooden house with a staircase, balcony and opening shutters.", "بيت خشبي من طابقين مع درج وشرفة ونوافذ تُفتح.", "בית עץ דו-קומתי עם מדרגות, מרפסת ותריסים שנפתחים."], featured: true, pieces: 24, tags: ["house", "بيت دمى", "בית בובות"] },
  { toy: "mini-kitchen", category: "dolls", price: 299, ageMin: 36, interests: ["pretend"], skills: ["imagination", "social", "numbers"], setting: "indoor", occasions: ["birthday", "holiday"], safety: ["small-parts"], materials: ["wood"], short: ["Clicking knobs, an oven that opens and a sink: cook up a whole pretend menu.", "مقابض تطقطق وفرن يُفتح ومغسلة: حضّروا قائمة طعام كاملة بالخيال.", "כפתורים שמקליקים, תנור שנפתח וכיור: מבשלים תפריט שלם בדמיון."], pieces: 12, tags: ["kitchen", "مطبخ", "מטבח"] },
  { toy: "toy-house", category: "dolls", price: 119, ageMin: 24, interests: ["pretend", "building"], skills: ["imagination"], setting: "indoor", occasions: ["just-because", "reward"], materials: ["wood"], short: ["A small cottage with a chimney, perfect for a town of tiny neighbours.", "كوخ صغير بمدخنة، مثالي لبلدة من الجيران الصغار.", "בקתה קטנה עם ארובה, מושלמת לעיירה של שכנים קטנים."], tags: ["house", "بيت", "בית"] },
  { toy: "toy-castle", category: "dolls", price: 349, ageMin: 48, interests: ["pretend", "building"], skills: ["imagination", "social"], setting: "indoor", occasions: ["birthday", "holiday"], safety: ["small-parts"], materials: ["wood", "plastic"], short: ["Towers, flags and a drawbridge that really lifts, for knights and princesses.", "أبراج وأعلام وجسر متحرك يرتفع فعلاً، للفرسان والأميرات.", "מגדלים, דגלים וגשר נע שבאמת מתרומם, לאבירים ולנסיכות."], pieces: 18, tags: ["castle", "قلعة", "טירה"] },
  { toy: "ferris-wheel", category: "dolls", price: 159, ageMin: 36, interests: ["pretend", "science"], skills: ["fine-motor", "stem"], setting: "indoor", occasions: ["birthday"], safety: ["small-parts"], materials: ["plastic"], short: ["Turn the crank and the gondolas swing round, just like at the fair.", "أدِر المقبض فتدور العربات كما في مدينة الملاهي.", "מסובבים את הידית והקרונות מסתובבים, בדיוק כמו בלונה פארק."], isNew: true, tags: ["fair", "دولاب", "גלגל ענק"] },

  // ── Baby Toys ──
  { toy: "stacking-rings", category: "baby", price: 49.9, ageMin: 6, ageMax: 36, interests: ["puzzles"], skills: ["fine-motor", "problem-solving", "sensory"], setting: "indoor", occasions: ["newborn", "birthday"], materials: ["wood"], short: ["Rainbow rings in five sizes to stack, sort and roll.", "حلقات بألوان قوس قزح بخمسة أحجام للترتيب والفرز والدحرجة.", "טבעות בצבעי הקשת בחמישה גדלים לערימה, למיון ולגלגול."], featured: true, pieces: 6, tags: ["stacker", "حلقات", "טבעות"] },
  { toy: "baby-rattle", category: "baby", price: 34.9, ageMin: 0, ageMax: 18, interests: ["music"], skills: ["sensory", "fine-motor"], setting: "indoor", occasions: ["newborn"], materials: ["silicone", "wood"], short: ["A light rattle with a gentle sound and a silicone ring for teething gums.", "خشخيشة خفيفة بصوت هادئ وحلقة سيليكون للثة عند التسنين.", "רעשן קל עם צליל עדין וטבעת סיליקון לחניכיים בבקיעת שיניים."], tags: ["rattle", "خشخيشة", "רעשן"] },
  { toy: "activity-cube", category: "baby", price: 189, ageMin: 12, ageMax: 48, interests: ["puzzles"], skills: ["fine-motor", "problem-solving", "numbers"], setting: "indoor", occasions: ["birthday", "newborn"], materials: ["wood"], short: ["Five busy sides: bead maze, gears, a clock, sliding shapes and peek-a-boo doors.", "خمسة جوانب مليئة بالنشاط: متاهة خرز وتروس وساعة وأشكال منزلقة وأبواب مخفية.", "חמש פאות עמוסות: מבוך חרוזים, גלגלי שיניים, שעון, צורות מחליקות ודלתות קוקו."], featured: true, tags: ["cube", "مكعب نشاط", "קוביית פעילות"] },
  { toy: "shape-sorter", category: "baby", price: 69.9, ageMin: 12, ageMax: 36, interests: ["puzzles"], skills: ["problem-solving", "fine-motor"], setting: "indoor", occasions: ["birthday"], materials: ["wood"], short: ["Find the right hole for every shape: a first puzzle that clicks.", "ابحث عن الفتحة المناسبة لكل شكل: أول لغز يُفهم بسهولة.", "מוצאים את החור הנכון לכל צורה: פאזל ראשון שמתחבר."], pieces: 9, tags: ["sorter", "فرز الأشكال", "ממיין צורות"] },
  { toy: "rocking-horse", category: "baby", price: 399, ageMin: 18, ageMax: 60, interests: ["animals", "pretend"], skills: ["gross-motor"], setting: "indoor", occasions: ["birthday", "holiday"], safety: ["adult-supervision"], materials: ["wood"], short: ["A sturdy wooden horse with a low seat and wide rockers for safe gallops.", "حصان خشبي متين بمقعد منخفض وقاعدة هزّازة عريضة لركض آمن.", "סוס עץ יציב עם מושב נמוך ונדנדות רחבות לדהרה בטוחה."], tags: ["horse", "حصان", "סוס"] },

  // ── Educational ──
  { toy: "alphabet-block", category: "educational", price: 79.9, ageMin: 18, ageMax: 72, interests: ["puzzles", "building"], skills: ["language", "fine-motor"], setting: "indoor", occasions: ["birthday", "school"], materials: ["wood"], short: ["Twenty-eight wooden blocks with Arabic, Hebrew and English letters.", "ثمانية وعشرون مكعباً خشبياً بالحروف العربية والعبرية والإنجليزية.", "עשרים ושמונה קוביות עץ עם אותיות בערבית, בעברית ובאנגלית."], featured: true, pieces: 28, tags: ["letters", "حروف", "אותיות"] },
  { toy: "number-block", category: "educational", price: 69.9, ageMin: 18, ageMax: 72, interests: ["puzzles"], skills: ["numbers", "fine-motor"], setting: "indoor", occasions: ["school", "birthday"], materials: ["wood"], short: ["Counting blocks 0–9 with dots to match each number.", "مكعبات للعدّ من ٠ إلى ٩ مع نقاط تطابق كل رقم.", "קוביות ספירה 0–9 עם נקודות שמתאימות לכל מספר."], pieces: 10, tags: ["numbers", "أرقام", "מספרים"] },
  { toy: "wooden-puzzle", category: "educational", price: 54.9, ageMin: 24, ageMax: 72, interests: ["puzzles", "animals"], skills: ["problem-solving", "fine-motor"], setting: "indoor", occasions: ["reward", "school"], materials: ["wood"], short: ["Chunky pieces with big knobs, easy for small fingers to lift and fit.", "قطع سميكة بمقابض كبيرة، سهلة الرفع والتركيب للأصابع الصغيرة.", "חלקים עבים עם ידיות גדולות, קלים להרמה ולהתאמה לאצבעות קטנות."], pieces: 8, tags: ["puzzle", "بازل", "פאזל"] },
  { toy: "board-game", category: "educational", price: 99.9, ageMin: 60, interests: ["puzzles"], skills: ["social", "numbers", "memory"], setting: "indoor", occasions: ["holiday", "birthday"], safety: ["small-parts"], materials: ["cardboard", "wood"], short: ["A race-to-the-top family game with wooden pawns and a big friendly die.", "لعبة عائلية للسباق نحو القمة بقطع خشبية ونرد كبير.", "משחק משפחתי של מרוץ לפסגה עם חיילי עץ וקובייה גדולה."], tags: ["family game", "لعبة لوحية", "משחק קופסה"] },
  { toy: "xylophone", category: "educational", price: 84.9, ageMin: 12, ageMax: 72, interests: ["music"], skills: ["sensory", "creativity"], setting: "indoor", occasions: ["birthday", "newborn"], materials: ["wood", "metal"], short: ["Eight tuned metal keys and two mallets for first melodies.", "ثمانية مفاتيح معدنية مضبوطة ومطرقتان لأول الألحان.", "שמונה מקשי מתכת מכוונים ושני פטישונים למנגינות ראשונות."], featured: true, tags: ["music", "إكسيليفون", "קסילופון"] },
  { toy: "toy-drum", category: "educational", price: 74.9, ageMin: 18, interests: ["music"], skills: ["gross-motor", "creativity"], setting: "indoor", occasions: ["birthday"], materials: ["wood", "cotton"], short: ["A real-sounding little drum with two sticks and a shoulder strap.", "طبلة صغيرة بصوت حقيقي مع عصوين وحزام للكتف.", "תוף קטן עם צליל אמיתי, שני מקלות ורצועת כתף."], tags: ["drum", "طبلة", "תוף"] },
  { toy: "toy-guitar", category: "educational", price: 119, ageMin: 36, interests: ["music"], skills: ["creativity", "fine-motor"], setting: "indoor", occasions: ["birthday", "holiday"], materials: ["wood"], short: ["Six nylon strings and tuning pegs: a guitar that plays in tune.", "ستة أوتار نايلون ومفاتيح ضبط: غيتار يعزف بنغمة صحيحة.", "שישה מיתרי ניילון ויתדות כיוון: גיטרה שמנגנת בכיוון נכון."], isNew: true, tags: ["guitar", "غيتار", "גיטרה"] },
  { toy: "spinning-top", category: "educational", price: 29.9, ageMin: 36, interests: ["science"], skills: ["fine-motor", "stem"], setting: "both", occasions: ["reward", "just-because"], materials: ["wood"], short: ["A classic wooden top that hums as it spins. How long can you keep it going?", "خذروف خشبي كلاسيكي يطنّ وهو يدور. كم من الوقت تستطيع إبقاءه؟", "סביבון עץ קלאסי שמזמזם בזמן שהוא מסתובב. כמה זמן תצליחו להחזיק אותו?"], tags: ["top", "خذروف", "סביבון"] },

  // ── Robots & Technology ──
  { toy: "toy-robot", category: "robots", price: 149, compareAt: 179, ageMin: 48, interests: ["robots", "science"], skills: ["stem", "imagination"], setting: "indoor", occasions: ["birthday", "reward"], safety: ["batteries"], materials: ["plastic", "metal"], short: ["A wind-up style robot with glowing eyes, waving arms and a spinning antenna.", "روبوت بعيون مضيئة وذراعين تلوّحان وهوائي يدور.", "רובוט עם עיניים זוהרות, ידיים שמנופפות ואנטנה מסתובבת."], featured: true, tags: ["robot", "روبوت", "רובוט"] },
  { toy: "rover-bot", category: "robots", price: 189, ageMin: 72, interests: ["robots", "science", "space"], skills: ["stem", "problem-solving"], setting: "both", occasions: ["birthday", "school"], safety: ["batteries", "small-parts"], materials: ["plastic"], short: ["A six-wheeled explorer that climbs bumps and carries a little sample arm.", "مستكشف بست عجلات يتسلّق العوائق ويحمل ذراعاً صغيرة لجمع العينات.", "רכב סייר בעל שישה גלגלים שמטפס על מכשולים ונושא זרוע דגימות קטנה."], isNew: true, tags: ["rover", "مستكشف", "רובר"] },
  { toy: "rocket", category: "robots", price: 89.9, ageMin: 36, interests: ["space", "science"], skills: ["imagination", "stem"], setting: "indoor", occasions: ["birthday", "reward"], materials: ["plastic"], short: ["A three-stage rocket that comes apart to show its crew cabin and engines.", "صاروخ من ثلاث مراحل ينفصل ليكشف مقصورة الطاقم والمحركات.", "טיל תלת-שלבי שמתפרק ומראה את תא הצוות ואת המנועים."], featured: true, tags: ["space", "صاروخ", "טיל"] },
  { toy: "flying-saucer", category: "robots", price: 79.9, ageMin: 36, interests: ["space"], skills: ["imagination"], setting: "indoor", occasions: ["just-because", "birthday"], safety: ["batteries"], materials: ["plastic"], short: ["A friendly saucer with a glass dome and a ring of colour-changing lights.", "صحن طائر ودود بقبة زجاجية وحلقة أضواء تتغيّر ألوانها.", "צלחת מעופפת חביבה עם כיפת זכוכית וטבעת אורות מתחלפים."], tags: ["ufo", "صحن طائر", "צלחת מעופפת"] },

  // ── Cars & Vehicles ──
  { toy: "racing-car", category: "vehicles", price: 59.9, ageMin: 36, interests: ["vehicles", "sports"], skills: ["gross-motor"], setting: "both", occasions: ["birthday", "reward"], materials: ["plastic", "rubber"], short: ["A low racer with rubber tyres and a spoiler, built for speed on any floor.", "سيارة سباق منخفضة بإطارات مطاطية وجناح خلفي، مصممة للسرعة على أي أرضية.", "מכונית מרוץ נמוכה עם צמיגי גומי וכנף, בנויה למהירות על כל רצפה."], featured: true, tags: ["race car", "سيارة", "מכונית"] },
  { toy: "city-car", category: "vehicles", price: 44.9, ageMin: 24, interests: ["vehicles"], skills: ["imagination"], setting: "both", occasions: ["reward", "just-because"], materials: ["recycled-plastic"], short: ["A round little city car with opening doors, made from recycled plastic.", "سيارة مدينة صغيرة مستديرة بأبواب تُفتح، من بلاستيك معاد تدويره.", "מכונית עיר קטנה ועגלגלה עם דלתות שנפתחות, מפלסטיק ממוחזר."], tags: ["car", "سيارة", "מכונית"] },
  { toy: "rc-truck", category: "vehicles", price: 229, compareAt: 269, ageMin: 72, interests: ["vehicles", "science"], skills: ["fine-motor", "stem"], setting: "outdoor", occasions: ["birthday", "holiday"], safety: ["batteries"], materials: ["plastic", "rubber"], short: ["A remote-control monster truck with big suspension for the garden and park.", "شاحنة ضخمة بالتحكم عن بعد مع نظام تعليق كبير للحديقة والمتنزه.", "משאית מפלצת על שלט עם מתלים גדולים לגינה ולפארק."], featured: true, tags: ["remote control", "تحكم عن بعد", "שלט רחוק"] },
  { toy: "dump-truck", category: "building", price: 79.9, ageMin: 24, interests: ["vehicles", "building"], skills: ["gross-motor", "imagination"], setting: "both", occasions: ["birthday"], materials: ["recycled-plastic"], short: ["A tipping dump truck that hauls sand, blocks and anything else that fits.", "شاحنة قلّابة تنقل الرمل والمكعبات وكل ما يتسع فيها.", "משאית רכינה שסוחבת חול, קוביות וכל מה שנכנס."], tags: ["truck", "شاحنة", "משאית"] },
  { toy: "excavator", category: "building", price: 99.9, ageMin: 36, interests: ["vehicles", "building"], skills: ["fine-motor", "stem"], setting: "both", occasions: ["birthday", "reward"], materials: ["plastic"], short: ["Turn the cab and work the arm and bucket to dig real sand.", "أدِر المقصورة وحرّك الذراع والدلو لتحفر رملاً حقيقياً.", "מסובבים את התא ומפעילים את הזרוע והכף כדי לחפור חול אמיתי."], featured: true, tags: ["digger", "حفارة", "מחפר"] },
  { toy: "cement-mixer", category: "building", price: 94.9, ageMin: 36, interests: ["vehicles", "building"], skills: ["imagination"], setting: "both", occasions: ["birthday"], materials: ["plastic"], short: ["A cement mixer whose drum turns as it rolls along the building site.", "خلّاطة إسمنت يدور خزانها وهي تسير في موقع البناء.", "מערבל בטון שהתוף שלו מסתובב כשהוא נוסע באתר הבנייה."], tags: ["mixer", "خلاطة", "מערבל"] },
  { toy: "train-engine", category: "vehicles", price: 89.9, ageMin: 36, interests: ["vehicles"], skills: ["imagination", "fine-motor"], setting: "indoor", occasions: ["birthday", "holiday"], materials: ["wood"], short: ["A wooden steam engine with magnetic couplings for any number of wagons.", "قاطرة بخارية خشبية بوصلات مغناطيسية لأي عدد من العربات.", "קטר קיטור מעץ עם מחברים מגנטיים לכמה קרונות שרוצים."], featured: true, safety: ["magnets"], tags: ["train", "قطار", "רכבת"] },
  { toy: "train-wagon", category: "vehicles", price: 39.9, ageMin: 36, interests: ["vehicles"], skills: ["imagination"], setting: "indoor", occasions: ["reward"], safety: ["magnets"], materials: ["wood"], short: ["An open wagon that clicks onto the engine and carries cargo or passengers.", "عربة مفتوحة تتصل بالقاطرة وتحمل البضائع أو الركاب.", "קרון פתוח שמתחבר לקטר ונושא מטען או נוסעים."], tags: ["wagon", "عربة", "קרון"] },
  { toy: "rail-track", category: "vehicles", price: 119, ageMin: 36, interests: ["vehicles", "building"], skills: ["problem-solving", "fine-motor"], setting: "indoor", occasions: ["birthday", "holiday"], materials: ["wood"], short: ["Curves, straights and a bridge: 24 pieces of track to build a whole railway.", "منحنيات وخطوط مستقيمة وجسر: ٢٤ قطعة لبناء سكة حديد كاملة.", "עיקולים, ישרים וגשר: 24 חלקי מסילה לבניית רכבת שלמה."], pieces: 24, tags: ["track", "سكة", "מסילה"] },
  { toy: "toy-airplane", category: "vehicles", price: 69.9, ageMin: 36, interests: ["vehicles"], skills: ["imagination"], setting: "both", occasions: ["birthday", "reward"], materials: ["wood"], short: ["A propeller plane with a spinning nose and wide wings for take-off.", "طائرة بمروحة دوّارة وجناحين عريضين للإقلاع.", "מטוס עם מדחף מסתובב וכנפיים רחבות להמראה."], tags: ["plane", "طائرة", "מטוס"] },
  { toy: "helicopter", category: "vehicles", price: 74.9, ageMin: 36, interests: ["vehicles"], skills: ["imagination"], setting: "indoor", occasions: ["reward"], materials: ["plastic"], short: ["A rescue helicopter with spinning rotors and a winch that lowers a rope.", "مروحية إنقاذ بمراوح دوّارة ورافعة تُنزل حبلاً.", "מסוק חילוץ עם רוטורים מסתובבים וכננת שמורידה חבל."], isNew: true, tags: ["helicopter", "مروحية", "מסוק"] },
  { toy: "sail-boat", category: "vehicles", price: 54.9, ageMin: 36, interests: ["vehicles", "nature"], skills: ["imagination"], setting: "both", occasions: ["just-because"], materials: ["wood", "cotton"], short: ["A wooden sailboat with a cotton sail that really floats in the bath or pool.", "قارب شراعي خشبي بشراع قطني يطفو فعلاً في الحوض أو البركة.", "סירת מפרש מעץ עם מפרש כותנה שבאמת צפה באמבטיה או בבריכה."], tags: ["boat", "قارب", "סירה"] },
  { toy: "submarine", category: "vehicles", price: 49.9, ageMin: 36, interests: ["vehicles", "nature", "science"], skills: ["imagination"], setting: "both", occasions: ["reward"], materials: ["plastic"], short: ["A bath submarine with a periscope and a propeller that turns as it glides.", "غواصة للحمّام بمنظار ومروحة تدور وهي تنزلق.", "צוללת אמבטיה עם פריסקופ ומדחף שמסתובב בזמן שהיא שטה."], tags: ["submarine", "غواصة", "צוללת"] },

  // ── Building ──
  { toy: "building-brick", category: "building", price: 129, compareAt: 149, ageMin: 48, interests: ["building"], skills: ["creativity", "stem", "fine-motor"], setting: "indoor", occasions: ["birthday", "holiday", "school"], safety: ["small-parts"], materials: ["plastic"], short: ["A box of 120 clicking bricks in bright colours, with ideas to build.", "علبة من ١٢٠ قطعة بناء تتشابك بألوان زاهية، مع أفكار للبناء.", "קופסה של 120 לבני בנייה מתחברות בצבעים עזים, עם רעיונות לבנייה."], featured: true, pieces: 120, tags: ["bricks", "مكعبات", "לבנים"] },

  // ── Outdoor ──
  { toy: "beach-ball", category: "outdoor", price: 19.9, ageMin: 36, interests: ["sports", "nature"], skills: ["gross-motor", "social"], setting: "outdoor", occasions: ["just-because", "reward"], materials: ["plastic"], short: ["A big striped beach ball, light enough to float and easy to catch.", "كرة شاطئ كبيرة مخططة، خفيفة لتطفو وسهلة الالتقاط.", "כדור חוף גדול ומפוספס, קל מספיק כדי לצוף וקל לתפוס."], tags: ["ball", "كرة", "כדור"] },
  { toy: "kick-ball", category: "outdoor", price: 39.9, ageMin: 36, interests: ["sports"], skills: ["gross-motor", "social"], setting: "outdoor", occasions: ["birthday", "reward"], materials: ["rubber"], short: ["A soft-touch football in size 3, just right for young players.", "كرة قدم ناعمة الملمس بحجم ٣، مناسبة تماماً للاعبين الصغار.", "כדורגל רך למגע במידה 3, בדיוק לשחקנים צעירים."], tags: ["football", "كرة قدم", "כדורגל"] },
  { toy: "balance-bike", category: "outdoor", price: 349, compareAt: 399, ageMin: 24, ageMax: 60, interests: ["sports", "vehicles"], skills: ["gross-motor"], setting: "outdoor", occasions: ["birthday", "holiday"], safety: ["protective-gear", "adult-supervision"], materials: ["metal", "rubber"], short: ["A light balance bike with an adjustable seat: the easy way to learn to ride.", "دراجة توازن خفيفة بمقعد قابل للتعديل: الطريقة السهلة لتعلّم الركوب.", "אופני איזון קלים עם מושב מתכוונן: הדרך הקלה ללמוד לרכוב."], featured: true, tags: ["bike", "دراجة", "אופניים"] },
  { toy: "play-slide", category: "outdoor", price: 449, ageMin: 18, ageMax: 72, interests: ["sports"], skills: ["gross-motor"], setting: "both", occasions: ["birthday"], safety: ["adult-supervision"], materials: ["plastic"], short: ["A sturdy folding slide with wide steps and a gentle curve, indoors or out.", "زحليقة متينة قابلة للطي بدرجات عريضة ومنحنى لطيف، للداخل والخارج.", "מגלשה מתקפלת ויציבה עם מדרגות רחבות ועיקול עדין, בבית ובחוץ."], tags: ["slide", "زحليقة", "מגלשה"] },
  { toy: "hot-air-balloon", category: "outdoor", price: 34.9, ageMin: 36, interests: ["nature", "science"], skills: ["imagination"], setting: "indoor", occasions: ["just-because"], materials: ["cotton", "wood"], short: ["A hanging hot-air balloon with a tiny basket, to dream of far-away trips.", "منطاد معلّق بسلّة صغيرة، للحلم برحلات بعيدة.", "כדור פורח תלוי עם סל קטן, לחלום על טיולים רחוקים."], tags: ["balloon", "منطاد", "כדור פורח"] },
  { toy: "balloon", category: "outdoor", price: 14.9, ageMin: 96, interests: ["art"], skills: ["social"], setting: "both", occasions: ["birthday"], safety: ["balloons", "adult-supervision"], materials: ["rubber"], short: ["A pack of ten party balloons in bright colours.", "عبوة من عشرة بالونات حفلات بألوان زاهية.", "חבילה של עשרה בלוני מסיבה בצבעים עזים."], tags: ["party", "بالونات", "בלונים"] },
  { toy: "heart-balloon", category: "outdoor", price: 19.9, ageMin: 96, interests: ["art"], skills: ["social"], setting: "both", occasions: ["birthday", "just-because"], safety: ["balloons", "adult-supervision"], materials: ["plastic"], short: ["A shiny heart-shaped foil balloon for a gift with a message.", "بالون معدني لامع على شكل قلب لهدية برسالة.", "בלון נייר כסף מבריק בצורת לב למתנה עם מסר."], tags: ["heart", "قلب", "לב"] },
  { toy: "gift-box", category: "outdoor", price: 24.9, ageMin: 0, interests: ["art"], skills: ["creativity"], setting: "indoor", occasions: ["birthday", "holiday", "just-because"], materials: ["cardboard"], short: ["A sturdy gift box with a ribbon lid, ready to hide a surprise.", "علبة هدايا متينة بغطاء وشريطة، جاهزة لإخفاء مفاجأة.", "קופסת מתנה יציבה עם מכסה וסרט, מוכנה להסתיר הפתעה."], tags: ["gift", "هدية", "מתנה"] },
];

/** Information pages every store needs. The owner reviews them and adds the business's details. */
export const SEED_PAGES: { slug: string; title: [string, string, string]; body: [string, string, string] }[] = [
  {
    slug: "delivery",
    title: ["Delivery and pickup", "التوصيل والاستلام", "משלוחים ואיסוף"],
    body: [
      "We deliver to the cities listed at checkout; the fee and the expected days are shown before you pay. Orders over the free-delivery amount travel free. You can also pick your order up from the shop: we send a message when it is ready.",
      "نوصل إلى المدن المذكورة عند الدفع، وتظهر الرسوم وعدد الأيام المتوقع قبل الدفع. الطلبات التي تتجاوز مبلغ التوصيل المجاني تُوصل مجاناً. يمكنك أيضاً استلام طلبك من المتجر، وسنرسل لك رسالة عندما يكون جاهزاً.",
      "אנחנו שולחים לערים המופיעות בקופה; דמי המשלוח והימים הצפויים מוצגים לפני התשלום. הזמנות מעל סכום המשלוח החינם נשלחות בחינם. אפשר גם לאסוף את ההזמנה מהחנות: נשלח הודעה כשהיא מוכנה.",
    ],
  },
  {
    slug: "returns",
    title: ["Returns and cancellations", "الإرجاع والإلغاء", "החזרות וביטולים"],
    body: [
      "You may cancel a purchase within 14 days of receiving it, as consumer protection law allows, by contacting us with the order number. Toys are returned unused and in their packaging. The refund goes back to the way you paid. Details of cancellation fees, if any, follow the law.",
      "يمكنك إلغاء الشراء خلال ١٤ يوماً من استلامه وفق قانون حماية المستهلك، بالتواصل معنا مع رقم الطلب. تُعاد الألعاب غير مستعملة وفي تغليفها. يُعاد المبلغ بطريقة الدفع نفسها. تفاصيل رسوم الإلغاء، إن وُجدت، وفق القانون.",
      "ניתן לבטל רכישה תוך 14 יום מקבלתה, כפי שמאפשר חוק הגנת הצרכן, בפנייה אלינו עם מספר ההזמנה. הצעצועים מוחזרים ללא שימוש ובאריזתם. ההחזר מבוצע באמצעי התשלום. דמי ביטול, אם יש, לפי החוק.",
    ],
  },
  {
    slug: "privacy",
    title: ["Privacy", "الخصوصية", "פרטיות"],
    body: [
      "We keep only what an order needs: your name, phone, address and email if you give it. Card details are typed on the payment provider's secure page and never reach us. We count visits without cookies and share nothing with advertisers. Ask us at any time to see or delete your details.",
      "نحتفظ فقط بما يحتاجه الطلب: الاسم والهاتف والعنوان والبريد إن أعطيتنا إياه. تُكتب تفاصيل البطاقة في صفحة الدفع الآمنة لدى مزوّد الدفع ولا تصل إلينا. نحصي الزيارات دون ملفات تعريف ولا نشارك شيئاً مع المعلنين. يمكنك أن تطلب منا في أي وقت رؤية بياناتك أو حذفها.",
      "אנחנו שומרים רק את מה שהזמנה צריכה: שם, טלפון, כתובת ומייל אם נתתם. פרטי הכרטיס מוקלדים בדף התשלום המאובטח של ספק הסליקה ולא מגיעים אלינו. אנחנו סופרים ביקורים בלי עוגיות ולא משתפים דבר עם מפרסמים. אפשר לבקש מאיתנו בכל עת לראות או למחוק את הפרטים.",
    ],
  },
  {
    slug: "terms",
    title: ["Terms of sale", "شروط البيع", "תנאי מכירה"],
    body: [
      "Prices are in shekels and include VAT. An order is confirmed once it is paid or, for cash on delivery and pickup, once we confirm it. If a toy sells out after you order, we tell you and refund it in full. Age and safety notes are shown on every product: please read them.",
      "الأسعار بالشيكل وتشمل ضريبة القيمة المضافة. يُؤكد الطلب بعد دفعه، أو بعد تأكيدنا له في الدفع عند الاستلام أو الاستلام من المتجر. إذا نفدت لعبة بعد طلبك نبلغك ونعيد ثمنها كاملاً. ملاحظات العمر والسلامة تظهر على كل منتج: يُرجى قراءتها.",
      "המחירים בשקלים וכוללים מע\"מ. הזמנה מאושרת לאחר התשלום, או בתשלום במסירה ובאיסוף - לאחר שאנחנו מאשרים אותה. אם צעצוע אוזל אחרי ההזמנה, נודיע ונחזיר את מלוא הסכום. הערות גיל ובטיחות מופיעות בכל מוצר: נא לקרוא אותן.",
    ],
  },
  {
    slug: "accessibility",
    title: ["Accessibility statement", "بيان إمكانية الوصول", "הצהרת נגישות"],
    body: [
      "This store is built to work with a keyboard and screen readers, with readable contrast, and with motion reduced when your device asks for it. Every 3D scene has a plain version with photos and text. If something is hard to use, tell us and we will fix it.",
      "صُمم هذا المتجر ليعمل بلوحة المفاتيح وقارئات الشاشة، مع تباين واضح للقراءة، وحركة أقل عندما يطلب جهازك ذلك. لكل مشهد ثلاثي الأبعاد نسخة بسيطة بالصور والنص. إذا صعب عليك استخدام شيء فأخبرنا وسنصلحه.",
      "החנות בנויה לעבודה עם מקלדת וקוראי מסך, בניגודיות קריאה, ועם פחות תנועה כשהמכשיר מבקש זאת. לכל סצנה תלת-ממדית יש גרסה פשוטה עם תמונות וטקסט. אם משהו קשה לשימוש, ספרו לנו ונתקן. רכז/ת נגישות: יש להשלים שם ופרטי קשר.",
    ],
  },
  {
    slug: "about",
    title: ["About the shop", "عن المتجر", "על החנות"],
    body: [
      "A neighbourhood toy shop with a whole toy universe online. We choose toys that are safe, well made and fun for years, and we are happy to help you find the right gift.",
      "متجر ألعاب في الحي مع عالم كامل من الألعاب على الإنترنت. نختار ألعاباً آمنة ومتقنة الصنع وممتعة لسنوات، ويسعدنا مساعدتك في إيجاد الهدية المناسبة.",
      "חנות צעצועים שכונתית עם יקום שלם של צעצועים ברשת. אנחנו בוחרים צעצועים בטוחים, איכותיים ומהנים לשנים, ושמחים לעזור למצוא את המתנה הנכונה.",
    ],
  },
];
