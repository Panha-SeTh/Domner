/**
 * The "find your path" questionnaire: sixteen multiple-choice questions.
 *
 * Nothing here is a test — no answer is right or wrong. Each option adds a few
 * points to interest *tags* (see `scoring.ts`), and a handful of questions
 * instead set a *preference* that only reorders results (budget, scholarship
 * need, career outlook, life stage).
 *
 * The points live on the server on purpose: `GET /quiz/questions` sends the
 * wording and option ids, never the scoring, so the answer key is not sitting
 * in the browser.
 *
 * Every string is written in English and Khmer side by side, so a question can
 * never ship in one language and be missing in the other (a test checks). The
 * Khmer reuses the site's own terms — អាហារូបករណ៍ for scholarship, ជំនាញសិក្សា
 * for major, អាជីព for career — and should be read over by a native speaker.
 *
 * These sixteen are the DEFAULT questions. Admins can edit, add and archive
 * questions from the admin area; that live set is stored in the database
 * (models/QuizQuestion.ts) and seeded from this file the first time. This file
 * stays as the seed, the "reset to defaults" source, and the fallback when the
 * database holds no questions at all.
 *
 * A question set carries a version, bumped whenever a question or option is
 * added, archived or restored (never for rewording or re-scoring, since answers
 * are stored as ids, not text). Guests' saved progress is discarded when the
 * version moves on; saved results on an account simply ignore answers whose
 * question or option no longer exists.
 */

/** The version of the built-in defaults. A database set has its own, counted upwards. */
export const QUIZ_VERSION = 1;

/** Fewest answers the quiz will score. Fewer than this and the result is a guess. */
export const MIN_ANSWERS = 8;

/** Languages the quiz speaks. Matches the site's routes and the `locale` the email code already uses. */
export const LOCALES = ['en', 'km'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** Anything that is not exactly a supported locale — including a repeated query parameter — is English. */
export const toLocale = (raw: unknown): Locale => (raw === 'km' ? 'km' : DEFAULT_LOCALE);

/** One string in every supported language. */
export type Localised = Record<Locale, string>;

const t = (en: string, km: string): Localised => ({ en, km });

/**
 * The wording in one language, or English when that language has none. The
 * built-in questions are fully bilingual; an admin-written one may be English
 * only until someone translates it, and a blank must never reach a student.
 */
export const pick = (text: Localised, locale: Locale): string => text[locale] || text.en;

/** What the points are measured in. Every major's profile uses the same tags. */
export const TAGS = [
  'TECH',
  'BUSINESS',
  'BUILD',
  'CREATIVE',
  'SOCIETY',
  'SERVICE',
  'ANALYTICAL',
  'PEOPLE'
] as const;
export type Tag = (typeof TAGS)[number];
export type TagPoints = Partial<Record<Tag, number>>;

export type Level = 'school' | 'graduate' | 'university' | 'working';
export type Priority = 'pay' | 'enjoy' | 'security' | 'people';
export type Outlook = 'growth' | 'stable' | 'creative';
export type ScholarshipNeed = 'must' | 'helpful' | 'no';

/** Answers that shape how results are ordered, not which majors match. */
export interface Preferences {
  level?: Level;
  priority?: Priority;
  /** Yearly tuition ceiling in USD; Infinity means "no ceiling". */
  budgetCapUsd?: number;
  outlook?: Outlook;
  scholarship?: ScholarshipNeed;
}

export type Section = 'about-you' | 'interests' | 'style' | 'future';

export interface QuizOption {
  /** Stable, lower-case, unique within its question. Part of the public API. */
  id: string;
  text: Localised;
  points?: TagPoints;
  preference?: Preferences;
  /**
   * Completes "…because you ___". Only options that add points have one; it is
   * what turns a score into a sentence a student can read. In Khmer it completes
   * "ដោយសារអ្នក ___".
   */
  because?: Localised;
}

export interface QuizQuestion {
  /** 1-16. Part of the public API. */
  id: number;
  section: Section;
  text: Localised;
  options: QuizOption[];
}

export const DEFAULT_QUESTIONS: QuizQuestion[] = [
  /* ── About you ───────────────────────────────────────────────────────── */
  {
    id: 1,
    section: 'about-you',
    text: t('Where are you right now?', 'បច្ចុប្បន្នអ្នកស្ថិតនៅដំណាក់កាលណា?'),
    options: [
      { id: 'school', text: t('Grade 11-12', 'ថ្នាក់ទី១១-១២'), preference: { level: 'school' } },
      { id: 'graduate', text: t('Finished high school', 'បានបញ្ចប់វិទ្យាល័យ'), preference: { level: 'graduate' } },
      {
        id: 'university',
        text: t('At university', 'កំពុងសិក្សានៅសាកលវិទ្យាល័យ'),
        preference: { level: 'university' }
      },
      { id: 'working', text: t('Working', 'កំពុងធ្វើការ'), preference: { level: 'working' } }
    ]
  },
  {
    id: 2,
    section: 'about-you',
    text: t(
      'What matters most to you in a future job?',
      'តើអ្វីសំខាន់បំផុតសម្រាប់អ្នកក្នុងការងារនាពេលអនាគត?'
    ),
    options: [
      { id: 'pay', text: t('Good pay', 'ប្រាក់ខែល្អ'), preference: { priority: 'pay' } },
      {
        id: 'enjoy',
        text: t('Doing what I enjoy', 'ធ្វើអ្វីដែលខ្ញុំចូលចិត្ត'),
        preference: { priority: 'enjoy' }
      },
      { id: 'security', text: t('Job security', 'ការងារមានស្ថិរភាព'), preference: { priority: 'security' } },
      {
        id: 'people',
        text: t('Helping people', 'ជួយមនុស្សឯទៀត'),
        preference: { priority: 'people' },
        points: { SOCIETY: 1, SERVICE: 1 },
        because: t('want a job where you help people', 'ចង់បានការងារដែលជួយមនុស្សឯទៀត')
      }
    ]
  },
  {
    id: 3,
    section: 'about-you',
    text: t(
      'How much can you spend on tuition per year?',
      'តើអ្នកអាចចំណាយថ្លៃសិក្សាប៉ុន្មានក្នុងមួយឆ្នាំ?'
    ),
    options: [
      { id: 'under_600', text: t('Under $600', 'តិចជាង $600'), preference: { budgetCapUsd: 600 } },
      { id: '600_1500', text: t('$600 to $1,500', 'ពី $600 ដល់ $1,500'), preference: { budgetCapUsd: 1500 } },
      {
        id: '1500_3000',
        text: t('$1,500 to $3,000', 'ពី $1,500 ដល់ $3,000'),
        preference: { budgetCapUsd: 3000 }
      },
      { id: 'over_3000', text: t('Over $3,000', 'លើសពី $3,000'), preference: { budgetCapUsd: Infinity } }
    ]
  },

  /* ── Interests ───────────────────────────────────────────────────────── */
  {
    id: 4,
    section: 'interests',
    text: t(
      'What do you enjoy most in your free time?',
      'តើអ្នកចូលចិត្តធ្វើអ្វីបំផុតនៅពេលទំនេរ?'
    ),
    options: [
      {
        id: 'build',
        text: t('Building or fixing things', 'សាងសង់ ឬជួសជុលវត្ថុផ្សេងៗ'),
        points: { BUILD: 2, ANALYTICAL: 1 },
        because: t('enjoy building or fixing things', 'ចូលចិត្តសាងសង់ ឬជួសជុលវត្ថុផ្សេងៗ')
      },
      {
        id: 'design',
        text: t('Drawing, designing or editing videos', 'គូររូប រចនា ឬកាត់តវីដេអូ'),
        points: { CREATIVE: 2 },
        because: t('enjoy drawing, designing or editing videos', 'ចូលចិត្តគូររូប រចនា ឬកាត់តវីដេអូ')
      },
      {
        id: 'sell',
        text: t('Selling things or organising events', 'លក់ទំនិញ ឬរៀបចំព្រឹត្តិការណ៍'),
        points: { BUSINESS: 2, PEOPLE: 1 },
        because: t('enjoy selling things or organising events', 'ចូលចិត្តលក់ទំនិញ ឬរៀបចំព្រឹត្តិការណ៍')
      },
      {
        id: 'debate',
        text: t('Debating or reading the news', 'ជជែកដេញដោល ឬអានព័ត៌មាន'),
        points: { SOCIETY: 2 },
        because: t('enjoy debating and following the news', 'ចូលចិត្តជជែកដេញដោល និងតាមដានព័ត៌មាន')
      },
      {
        id: 'computers',
        text: t('Computers and games', 'កុំព្យូទ័រ និងហ្គេម'),
        points: { TECH: 2 },
        because: t('enjoy computers and games', 'ចូលចិត្តកុំព្យូទ័រ និងហ្គេម')
      },
      { id: 'unsure', text: t('Not sure', 'មិនប្រាកដ') }
    ]
  },
  {
    id: 5,
    section: 'interests',
    text: t('Which school subject do you like best?', 'តើអ្នកចូលចិត្តមុខវិជ្ជាអ្វីបំផុតនៅសាលា?'),
    options: [
      {
        id: 'math',
        text: t('Math or physics', 'គណិតវិទ្យា ឬរូបវិទ្យា'),
        points: { ANALYTICAL: 2, BUILD: 1 },
        because: t('like math and physics', 'ចូលចិត្តគណិតវិទ្យា និងរូបវិទ្យា')
      },
      {
        id: 'khmer',
        text: t('Khmer or history', 'ភាសាខ្មែរ ឬប្រវត្តិវិទ្យា'),
        points: { SOCIETY: 2 },
        because: t('like Khmer and history', 'ចូលចិត្តភាសាខ្មែរ និងប្រវត្តិវិទ្យា')
      },
      {
        id: 'art',
        text: t('Art', 'សិល្បៈ'),
        points: { CREATIVE: 2 },
        because: t('like art', 'ចូលចិត្តមុខវិជ្ជាសិល្បៈ')
      },
      {
        id: 'economics',
        text: t('Economics', 'សេដ្ឋកិច្ច'),
        points: { BUSINESS: 2, ANALYTICAL: 1 },
        because: t('like economics', 'ចូលចិត្តមុខវិជ្ជាសេដ្ឋកិច្ច')
      },
      {
        id: 'ict',
        text: t('ICT', 'ព័ត៌មានវិទ្យា (ICT)'),
        points: { TECH: 2 },
        because: t('like ICT', 'ចូលចិត្តព័ត៌មានវិទ្យា (ICT)')
      },
      { id: 'unsure', text: t('Not sure', 'មិនប្រាកដ') }
    ]
  },
  {
    id: 6,
    section: 'interests',
    text: t('Pick a weekend project.', 'ជ្រើសរើសគម្រោងមួយសម្រាប់ចុងសប្តាហ៍។'),
    options: [
      {
        id: 'app',
        text: t('Build an app or website', 'បង្កើតកម្មវិធី ឬគេហទំព័រ'),
        points: { TECH: 2 },
        because: t('would choose to build an app or website', 'នឹងជ្រើសរើសបង្កើតកម្មវិធី ឬគេហទំព័រ')
      },
      {
        id: 'logo',
        text: t("Redesign a shop's logo", 'រចនាឡូហ្គោរបស់ហាងមួយឡើងវិញ'),
        points: { CREATIVE: 2 },
        because: t(
          "would choose to redesign a shop's logo",
          'នឹងជ្រើសរើសរចនាឡូហ្គោរបស់ហាងមួយឡើងវិញ'
        )
      },
      {
        id: 'tour',
        text: t('Plan a tour for visitors', 'រៀបចំកម្មវិធីទេសចរណ៍សម្រាប់ភ្ញៀវ'),
        points: { SERVICE: 2, PEOPLE: 1 },
        because: t(
          'would choose to plan a tour for visitors',
          'នឹងជ្រើសរើសរៀបចំកម្មវិធីទេសចរណ៍សម្រាប់ភ្ញៀវ'
        )
      },
      {
        id: 'shop',
        text: t('Start a small online business', 'ចាប់ផ្តើមអាជីវកម្មតូចមួយលើអ៊ីនធឺណិត'),
        points: { BUSINESS: 2, TECH: 1 },
        because: t(
          'would choose to start a small online business',
          'នឹងជ្រើសរើសចាប់ផ្តើមអាជីវកម្មតូចមួយលើអ៊ីនធឺណិត'
        )
      },
      {
        id: 'bridge',
        text: t('Design a house or a bridge', 'រចនាផ្ទះ ឬស្ពានមួយ'),
        points: { BUILD: 2, CREATIVE: 1 },
        because: t('would choose to design a house or a bridge', 'នឹងជ្រើសរើសរចនាផ្ទះ ឬស្ពានមួយ')
      }
    ]
  },
  {
    id: 7,
    section: 'interests',
    text: t('Where would you love to work?', 'តើអ្នកចង់ធ្វើការនៅកន្លែងណាបំផុត?'),
    options: [
      {
        id: 'techco',
        text: t('A tech company', 'ក្រុមហ៊ុនបច្ចេកវិទ្យា'),
        points: { TECH: 2 },
        because: t('would love to work at a tech company', 'ចង់ធ្វើការនៅក្រុមហ៊ុនបច្ចេកវិទ្យា')
      },
      {
        id: 'studio',
        text: t('A design studio', 'ស្ទូឌីយោរចនា'),
        points: { CREATIVE: 2 },
        because: t('would love to work in a design studio', 'ចង់ធ្វើការនៅស្ទូឌីយោរចនា')
      },
      {
        id: 'hotel',
        text: t('A hotel or travel agency', 'សណ្ឋាគារ ឬភ្នាក់ងារទេសចរណ៍'),
        points: { SERVICE: 2 },
        because: t(
          'would love to work at a hotel or travel agency',
          'ចង់ធ្វើការនៅសណ្ឋាគារ ឬភ្នាក់ងារទេសចរណ៍'
        )
      },
      {
        id: 'site',
        text: t('A construction site or factory', 'ការដ្ឋានសំណង់ ឬរោងចក្រ'),
        points: { BUILD: 2 },
        because: t(
          'would love to work on a construction site or in a factory',
          'ចង់ធ្វើការនៅការដ្ឋានសំណង់ ឬរោងចក្រ'
        )
      },
      {
        id: 'bank',
        text: t('A bank or business office', 'ធនាគារ ឬការិយាល័យអាជីវកម្ម'),
        points: { BUSINESS: 2 },
        because: t(
          'would love to work in a bank or business office',
          'ចង់ធ្វើការនៅធនាគារ ឬការិយាល័យអាជីវកម្ម'
        )
      },
      {
        id: 'public',
        text: t('A court, ministry or NGO', 'តុលាការ ក្រសួង ឬអង្គការក្រៅរដ្ឋាភិបាល'),
        points: { SOCIETY: 2 },
        because: t(
          'would love to work in a court, ministry or NGO',
          'ចង់ធ្វើការនៅតុលាការ ក្រសួង ឬអង្គការក្រៅរដ្ឋាភិបាល'
        )
      }
    ]
  },
  {
    id: 8,
    section: 'interests',
    text: t('Which news story would you click first?', 'តើអ្នកនឹងចុចអានព័ត៌មានណាមុនគេ?'),
    options: [
      {
        id: 'ai',
        text: t('A new AI tool', 'ឧបករណ៍ AI ថ្មីមួយ'),
        points: { TECH: 2, ANALYTICAL: 1 },
        because: t('would click on news about a new AI tool', 'នឹងចុចអានព័ត៌មានអំពីឧបករណ៍ AI ថ្មី')
      },
      {
        id: 'building',
        text: t('A famous new building', 'អគារថ្មីដ៏ល្បីមួយ'),
        points: { BUILD: 1, CREATIVE: 1 },
        because: t('are drawn to news about famous buildings', 'ចាប់អារម្មណ៍នឹងព័ត៌មានអំពីអគារល្បីៗ')
      },
      {
        id: 'tourism',
        text: t('A tourism boom', 'ការកើនឡើងនៃវិស័យទេសចរណ៍'),
        points: { SERVICE: 2 },
        because: t('follow tourism news', 'តាមដានព័ត៌មានទេសចរណ៍')
      },
      {
        id: 'stocks',
        text: t('The stock market', 'ទីផ្សារភាគហ៊ុន'),
        points: { BUSINESS: 2, ANALYTICAL: 1 },
        because: t('follow the stock market', 'តាមដានទីផ្សារភាគហ៊ុន')
      },
      {
        id: 'law',
        text: t('A new law or an election', 'ច្បាប់ថ្មី ឬការបោះឆ្នោត'),
        points: { SOCIETY: 2 },
        because: t('follow news about laws and elections', 'តាមដានព័ត៌មានអំពីច្បាប់ និងការបោះឆ្នោត')
      }
    ]
  },
  {
    id: 9,
    section: 'interests',
    text: t('Which problem would you most like to solve?', 'តើអ្នកចង់ដោះស្រាយបញ្ហាអ្វីបំផុត?'),
    options: [
      {
        id: 'hacked',
        text: t('Hacked accounts', 'គណនីត្រូវបានហេកចូល'),
        points: { TECH: 2, ANALYTICAL: 1 },
        because: t('want to stop accounts from being hacked', 'ចង់បញ្ឈប់ការហេកគណនី')
      },
      {
        id: 'flooding',
        text: t('Flooding in the city', 'ទឹកជន់លិចទីក្រុង'),
        points: { BUILD: 2 },
        because: t('want to solve city flooding', 'ចង់ដោះស្រាយបញ្ហាទឹកជន់លិចទីក្រុង')
      },
      {
        id: 'guests',
        text: t('Unhappy hotel guests', 'ភ្ញៀវសណ្ឋាគារដែលមិនពេញចិត្ត'),
        points: { SERVICE: 2, PEOPLE: 1 },
        because: t(
          'want to turn unhappy guests into happy ones',
          'ចង់ធ្វើឲ្យភ្ញៀវដែលមិនពេញចិត្តក្លាយជាពេញចិត្ត'
        )
      },
      {
        id: 'losing',
        text: t('A business losing money', 'អាជីវកម្មដែលកំពុងខាតបង់'),
        points: { BUSINESS: 2, ANALYTICAL: 1 },
        because: t(
          'want to save a business that is losing money',
          'ចង់ជួយសង្គ្រោះអាជីវកម្មដែលកំពុងខាតបង់'
        )
      },
      {
        id: 'contract',
        text: t('An unfair contract', 'កិច្ចសន្យាដែលអយុត្តិធម៌'),
        points: { SOCIETY: 2 },
        because: t('want to fight unfair contracts', 'ចង់តស៊ូប្រឆាំងនឹងកិច្ចសន្យាដែលអយុត្តិធម៌')
      }
    ]
  },

  /* ── Strengths and work style ────────────────────────────────────────── */
  {
    id: 10,
    section: 'style',
    text: t('What do your friends say about you?', 'តើមិត្តភក្តិនិយាយអ្វីខ្លះអំពីអ្នក?'),
    options: [
      {
        id: 'logical',
        text: t("You're a logical problem-solver", 'អ្នកជាអ្នកដោះស្រាយបញ្ហាដោយសមហេតុផល'),
        points: { ANALYTICAL: 2 },
        because: t('are a logical problem-solver', 'ជាអ្នកដោះស្រាយបញ្ហាដោយសមហេតុផល')
      },
      {
        id: 'creative',
        text: t("You're creative", 'អ្នកមានគំនិតច្នៃប្រឌិត'),
        points: { CREATIVE: 2 },
        because: t('are creative', 'មានគំនិតច្នៃប្រឌិត')
      },
      {
        id: 'leader',
        text: t("You're a good talker or leader", 'អ្នកជាអ្នកនិយាយពូកែ ឬជាអ្នកដឹកនាំ'),
        points: { PEOPLE: 2 },
        because: t('are a good talker or leader', 'ជាអ្នកនិយាយពូកែ ឬជាអ្នកដឹកនាំ')
      },
      {
        id: 'careful',
        text: t("You're organised and careful", 'អ្នកមានសណ្តាប់ធ្នាប់ និងប្រុងប្រយ័ត្ន'),
        points: { ANALYTICAL: 1, BUSINESS: 1 },
        because: t('are organised and careful', 'មានសណ្តាប់ធ្នាប់ និងប្រុងប្រយ័ត្ន')
      }
    ]
  },
  {
    id: 11,
    section: 'style',
    text: t(
      'How do you feel about working with numbers?',
      'តើអ្នកមានអារម្មណ៍យ៉ាងណាចំពោះការធ្វើការជាមួយលេខ?'
    ),
    options: [
      {
        id: 'love',
        text: t('I love it', 'ខ្ញុំចូលចិត្តណាស់'),
        points: { ANALYTICAL: 2, BUSINESS: 1 },
        because: t('love working with numbers', 'ចូលចិត្តធ្វើការជាមួយលេខ')
      },
      {
        id: 'okay',
        text: t("It's okay", 'ធម្មតា'),
        points: { ANALYTICAL: 1 },
        because: t('are comfortable with numbers', 'មានភាពស្រួលជាមួយលេខ')
      },
      {
        id: 'words',
        text: t('I prefer words', 'ខ្ញុំចូលចិត្តអក្សរ និងពាក្យសម្ដីជាង'),
        points: { SOCIETY: 1, CREATIVE: 1 },
        because: t('prefer words to numbers', 'ចូលចិត្តពាក្យសម្ដីជាងលេខ')
      },
      { id: 'avoid', text: t('I avoid it', 'ខ្ញុំគេចវាង') }
    ]
  },
  {
    id: 12,
    section: 'style',
    text: t(
      'Do you prefer to work alone or with others?',
      'តើអ្នកចូលចិត្តធ្វើការតែម្នាក់ឯង ឬជាមួយអ្នកដទៃ?'
    ),
    options: [
      {
        id: 'solo',
        text: t('Mostly alone', 'ភាគច្រើនតែម្នាក់ឯង'),
        points: { TECH: 1, CREATIVE: 1 },
        because: t('prefer working alone', 'ចូលចិត្តធ្វើការតែម្នាក់ឯង')
      },
      { id: 'small', text: t('In a small team', 'ក្នុងក្រុមតូចមួយ') },
      {
        id: 'big',
        text: t('In a big team, with lots of people', 'ក្នុងក្រុមធំ ជាមួយមនុស្សច្រើន'),
        points: { PEOPLE: 2 },
        because: t('enjoy working with lots of people', 'ចូលចិត្តធ្វើការជាមួយមនុស្សច្រើន')
      }
    ]
  },
  {
    id: 13,
    section: 'style',
    text: t('What kind of work suits you?', 'តើការងារបែបណាដែលស័ក្តិសមនឹងអ្នក?'),
    options: [
      {
        id: 'hands',
        text: t('Hands-on work', 'ការងារដែលប្រើដៃធ្វើផ្ទាល់'),
        points: { BUILD: 2 },
        because: t('like hands-on work', 'ចូលចិត្តការងារដែលប្រើដៃធ្វើផ្ទាល់')
      },
      {
        id: 'desk',
        text: t('Work on a computer', 'ការងារលើកុំព្យូទ័រ'),
        points: { TECH: 1, ANALYTICAL: 1 },
        because: t('like working on a computer', 'ចូលចិត្តធ្វើការលើកុំព្យូទ័រ')
      },
      {
        id: 'mix',
        text: t('A mix of both', 'ចម្រុះទាំងពីរ'),
        points: { BUILD: 1, TECH: 1 },
        because: t(
          'like a mix of hands-on and computer work',
          'ចូលចិត្តការងារចម្រុះរវាងការប្រើដៃ និងកុំព្យូទ័រ'
        )
      },
      {
        id: 'people',
        text: t('Talking to people', 'និយាយជាមួយមនុស្ស'),
        points: { PEOPLE: 2, SERVICE: 1 },
        because: t('like talking to people', 'ចូលចិត្តនិយាយជាមួយមនុស្ស')
      }
    ]
  },
  {
    id: 14,
    section: 'style',
    text: t('How do you like to work?', 'តើអ្នកចូលចិត្តធ្វើការតាមរបៀបណា?'),
    options: [
      {
        id: 'steps',
        text: t('With clear rules and steps', 'តាមច្បាប់ និងជំហានច្បាស់លាស់'),
        points: { ANALYTICAL: 1, BUSINESS: 1 },
        because: t('like clear rules and steps', 'ចូលចិត្តច្បាប់ និងជំហានច្បាស់លាស់')
      },
      {
        id: 'free',
        text: t(
          'With the freedom to decide how',
          'ដោយមានសេរីភាពក្នុងការសម្រេចចិត្តថាត្រូវធ្វើយ៉ាងណា'
        ),
        points: { CREATIVE: 1 },
        because: t(
          'like the freedom to decide how to work',
          'ចូលចិត្តមានសេរីភាពក្នុងការសម្រេចចិត្តរបៀបធ្វើការ'
        )
      }
    ]
  },

  /* ── Future ──────────────────────────────────────────────────────────── */
  {
    id: 15,
    section: 'future',
    text: t('What would you rather have?', 'តើអ្នកចង់បានអ្វីជាងគេ?'),
    options: [
      {
        id: 'high_pay',
        text: t('High pay, but competitive', 'ប្រាក់ខែខ្ពស់ ប៉ុន្តែមានការប្រកួតប្រជែងខ្លាំង'),
        preference: { outlook: 'growth' }
      },
      {
        id: 'stable',
        text: t(
          'A stable job that is always in demand',
          'ការងារមានស្ថិរភាពដែលតែងតែមានតម្រូវការ'
        ),
        preference: { outlook: 'stable' }
      },
      {
        id: 'creative',
        text: t(
          'Creative freedom, even with lower pay',
          'សេរីភាពក្នុងការច្នៃប្រឌិត ទោះបីប្រាក់ខែទាបជាងក៏ដោយ'
        ),
        preference: { outlook: 'creative' },
        points: { CREATIVE: 1 },
        because: t('value creative freedom', 'ឲ្យតម្លៃលើសេរីភាពក្នុងការច្នៃប្រឌិត')
      }
    ]
  },
  {
    id: 16,
    section: 'future',
    text: t('Do you need a scholarship to study?', 'តើអ្នកត្រូវការអាហារូបករណ៍ដើម្បីសិក្សាដែរឬទេ?'),
    options: [
      {
        id: 'must',
        text: t('Yes, I must have one', 'បាទ/ចាស ខ្ញុំត្រូវតែមាន'),
        preference: { scholarship: 'must' }
      },
      {
        id: 'helpful',
        text: t('It would help', 'វានឹងជួយបាន'),
        preference: { scholarship: 'helpful' }
      },
      { id: 'no', text: t('No', 'ទេ'), preference: { scholarship: 'no' } }
    ]
  }
];

/** The built-in questions under their old name, for the tests and anything that wants the defaults. */
export const QUESTIONS = DEFAULT_QUESTIONS;

/**
 * The questions a student is actually asked, with lookups. Everything that
 * scores, validates or explains takes one of these, so the same code serves the
 * built-in defaults and whatever an admin has made of them.
 */
export interface QuestionSet {
  version: number;
  questions: QuizQuestion[];
  /** Answers needed before a result is worth showing. */
  minAnswers: number;
  findQuestion: (id: number) => QuizQuestion | undefined;
  findOption: (questionId: number, optionId: string) => QuizOption | undefined;
}

export const buildQuestionSet = (questions: QuizQuestion[], version = QUIZ_VERSION): QuestionSet => {
  const byId = new Map(questions.map(q => [q.id, q]));
  return {
    version,
    questions,
    minAnswers: Math.min(MIN_ANSWERS, questions.length),
    findQuestion: id => byId.get(id),
    findOption: (questionId, optionId) => byId.get(questionId)?.options.find(o => o.id === optionId)
  };
};

export const DEFAULT_SET: QuestionSet = buildQuestionSet(DEFAULT_QUESTIONS, QUIZ_VERSION);

export const findQuestion = DEFAULT_SET.findQuestion;
export const findOption = DEFAULT_SET.findOption;
