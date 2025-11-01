// Centralized learning modules content
// Each text string refers to i18n keys defined in i18n-context.tsx

export interface Lesson {
  textKey: string;
  videos: string[]; // YouTube video IDs
  pointsKeys?: string[]; // bullet-point learning outcomes/content
}

export interface QA {
  qKey: string;
  optionsKeys: string[];
  answer: number; // index of correct option
}

export interface ModuleDef {
  id: string; // '1' | '2' | '3' | '4'
  titleKey: string;
  lessons: Lesson[];
  quiz: QA[];
  test: QA[];
  simulator?: boolean;
}

// Note: Video IDs are educational overviews suitable for basics.
// SSo_EIwHSd4, 2yOFvV-NSeY are well-known blockchain explainers.

export const LEARN_MODULES: ModuleDef[] = [
  {
    id: '1',
    titleKey: 'learn.md.1.title',
    lessons: [
      { textKey: 'learn.md.1.lesson1', videos: ['bBC-nXj3Ng4'], pointsKeys: [
        'learn.md.1.lesson1.p1','learn.md.1.lesson1.p2','learn.md.1.lesson1.p3','learn.md.1.lesson1.p4','learn.md.1.lesson1.p5'
      ] },
      { textKey: 'learn.md.1.lesson2', videos: ['SSo_EIwHSd4'], pointsKeys: [
        'learn.md.1.lesson2.p1','learn.md.1.lesson2.p2','learn.md.1.lesson2.p3','learn.md.1.lesson2.p4','learn.md.1.lesson2.p5'
      ] },
      { textKey: 'learn.md.1.lesson3', videos: [], pointsKeys: [
        'learn.md.1.lesson3.p1','learn.md.1.lesson3.p2','learn.md.1.lesson3.p3','learn.md.1.lesson3.p4','learn.md.1.lesson3.p5'
      ] },
    ],
    quiz: [
      { qKey: 'learn.md.1.quiz1.q', optionsKeys: ['learn.md.1.quiz1.opt0','learn.md.1.quiz1.opt1','learn.md.1.quiz1.opt2'], answer: 1 },
      { qKey: 'learn.md.1.quiz2.q', optionsKeys: ['learn.md.1.quiz2.opt0','learn.md.1.quiz2.opt1','learn.md.1.quiz2.opt2'], answer: 0 },
      { qKey: 'learn.md.1.quiz3.q', optionsKeys: ['learn.md.1.quiz3.opt0','learn.md.1.quiz3.opt1','learn.md.1.quiz3.opt2'], answer: 2 },
      { qKey: 'learn.md.1.quiz4.q', optionsKeys: ['learn.md.1.quiz4.opt0','learn.md.1.quiz4.opt1','learn.md.1.quiz4.opt2'], answer: 1 },
      { qKey: 'learn.md.1.quiz5.q', optionsKeys: ['learn.md.1.quiz5.opt0','learn.md.1.quiz5.opt1','learn.md.1.quiz5.opt2'], answer: 2 },
    ],
    test: [
      { qKey: 'learn.md.1.test1.q', optionsKeys: ['learn.md.1.test1.opt0','learn.md.1.test1.opt1'], answer: 1 },
      { qKey: 'learn.md.1.test2.q', optionsKeys: ['learn.md.1.test2.opt0','learn.md.1.test2.opt1'], answer: 0 },
      { qKey: 'learn.md.1.test3.q', optionsKeys: ['learn.md.1.test3.opt0','learn.md.1.test3.opt1'], answer: 1 },
      { qKey: 'learn.md.1.test4.q', optionsKeys: ['learn.md.1.test4.opt0','learn.md.1.test4.opt1'], answer: 0 },
      { qKey: 'learn.md.1.test5.q', optionsKeys: ['learn.md.1.test5.opt0','learn.md.1.test5.opt1'], answer: 1 },
    ],
  },
  {
    id: '2',
    titleKey: 'learn.md.2.title',
    lessons: [
      { textKey: 'learn.md.2.lesson1', videos: ['SSo_EIwHSd4'], pointsKeys: [
        'learn.md.2.lesson1.p1','learn.md.2.lesson1.p2','learn.md.2.lesson1.p3','learn.md.2.lesson1.p4','learn.md.2.lesson1.p5'
      ] },
      { textKey: 'learn.md.2.lesson2', videos: [], pointsKeys: [
        'learn.md.2.lesson2.p1','learn.md.2.lesson2.p2','learn.md.2.lesson2.p3','learn.md.2.lesson2.p4','learn.md.2.lesson2.p5'
      ] },
      { textKey: 'learn.md.2.lesson3', videos: [], pointsKeys: [
        'learn.md.2.lesson3.p1','learn.md.2.lesson3.p2','learn.md.2.lesson3.p3','learn.md.2.lesson3.p4','learn.md.2.lesson3.p5'
      ] },
    ],
    quiz: [
      { qKey: 'learn.md.2.quiz1.q', optionsKeys: ['learn.md.2.quiz1.opt0','learn.md.2.quiz1.opt1','learn.md.2.quiz1.opt2'], answer: 0 },
      { qKey: 'learn.md.2.quiz2.q', optionsKeys: ['learn.md.2.quiz2.opt0','learn.md.2.quiz2.opt1','learn.md.2.quiz2.opt2'], answer: 1 },
      { qKey: 'learn.md.2.quiz3.q', optionsKeys: ['learn.md.2.quiz3.opt0','learn.md.2.quiz3.opt1','learn.md.2.quiz3.opt2'], answer: 2 },
      { qKey: 'learn.md.2.quiz4.q', optionsKeys: ['learn.md.2.quiz4.opt0','learn.md.2.quiz4.opt1','learn.md.2.quiz4.opt2'], answer: 0 },
      { qKey: 'learn.md.2.quiz5.q', optionsKeys: ['learn.md.2.quiz5.opt0','learn.md.2.quiz5.opt1','learn.md.2.quiz5.opt2'], answer: 1 },
    ],
    test: [
      { qKey: 'learn.md.2.test1.q', optionsKeys: ['learn.md.2.test1.opt0','learn.md.2.test1.opt1'], answer: 0 },
      { qKey: 'learn.md.2.test2.q', optionsKeys: ['learn.md.2.test2.opt0','learn.md.2.test2.opt1'], answer: 1 },
      { qKey: 'learn.md.2.test3.q', optionsKeys: ['learn.md.2.test3.opt0','learn.md.2.test3.opt1'], answer: 0 },
      { qKey: 'learn.md.2.test4.q', optionsKeys: ['learn.md.2.test4.opt0','learn.md.2.test4.opt1'], answer: 1 },
      { qKey: 'learn.md.2.test5.q', optionsKeys: ['learn.md.2.test5.opt0','learn.md.2.test5.opt1'], answer: 0 },
    ],
  },
  {
    id: '3',
    titleKey: 'learn.md.3.title',
    lessons: [
      { textKey: 'learn.md.3.lesson1', videos: [], pointsKeys: [
        'learn.md.3.lesson1.p1','learn.md.3.lesson1.p2','learn.md.3.lesson1.p3','learn.md.3.lesson1.p4','learn.md.3.lesson1.p5'
      ] },
      { textKey: 'learn.md.3.lesson2', videos: [], pointsKeys: [
        'learn.md.3.lesson2.p1','learn.md.3.lesson2.p2','learn.md.3.lesson2.p3','learn.md.3.lesson2.p4','learn.md.3.lesson2.p5'
      ] },
      { textKey: 'learn.md.3.lesson3', videos: [], pointsKeys: [
        'learn.md.3.lesson3.p1','learn.md.3.lesson3.p2','learn.md.3.lesson3.p3','learn.md.3.lesson3.p4','learn.md.3.lesson3.p5'
      ] },
    ],
    quiz: [
      { qKey: 'learn.md.3.quiz1.q', optionsKeys: ['learn.md.3.quiz1.opt0','learn.md.3.quiz1.opt1'], answer: 1 },
      { qKey: 'learn.md.3.quiz2.q', optionsKeys: ['learn.md.3.quiz2.opt0','learn.md.3.quiz2.opt1'], answer: 0 },
      { qKey: 'learn.md.3.quiz3.q', optionsKeys: ['learn.md.3.quiz3.opt0','learn.md.3.quiz3.opt1'], answer: 1 },
      { qKey: 'learn.md.3.quiz4.q', optionsKeys: ['learn.md.3.quiz4.opt0','learn.md.3.quiz4.opt1'], answer: 0 },
      { qKey: 'learn.md.3.quiz5.q', optionsKeys: ['learn.md.3.quiz5.opt0','learn.md.3.quiz5.opt1'], answer: 0 },
    ],
    test: [
      { qKey: 'learn.md.3.test1.q', optionsKeys: ['learn.md.3.test1.opt0','learn.md.3.test1.opt1'], answer: 0 },
      { qKey: 'learn.md.3.test2.q', optionsKeys: ['learn.md.3.test2.opt0','learn.md.3.test2.opt1'], answer: 1 },
      { qKey: 'learn.md.3.test3.q', optionsKeys: ['learn.md.3.test3.opt0','learn.md.3.test3.opt1'], answer: 0 },
      { qKey: 'learn.md.3.test4.q', optionsKeys: ['learn.md.3.test4.opt0','learn.md.3.test4.opt1'], answer: 1 },
      { qKey: 'learn.md.3.test5.q', optionsKeys: ['learn.md.3.test5.opt0','learn.md.3.test5.opt1'], answer: 0 },
    ],
  },
  {
    id: '4',
    titleKey: 'learn.md.4.title',
    lessons: [
  { textKey: 'learn.md.4.lesson1', videos: ['BNYvbwmrjoA'], pointsKeys: [
        'learn.md.4.lesson1.p1','learn.md.4.lesson1.p2','learn.md.4.lesson1.p3','learn.md.4.lesson1.p4','learn.md.4.lesson1.p5'
      ] },
      { textKey: 'learn.md.4.lesson2', videos: [], pointsKeys: [
        'learn.md.4.lesson2.p1','learn.md.4.lesson2.p2','learn.md.4.lesson2.p3','learn.md.4.lesson2.p4','learn.md.4.lesson2.p5'
      ] },
      { textKey: 'learn.md.4.lesson3', videos: [], pointsKeys: [
        'learn.md.4.lesson3.p1','learn.md.4.lesson3.p2','learn.md.4.lesson3.p3','learn.md.4.lesson3.p4','learn.md.4.lesson3.p5'
      ] },
    ],
    quiz: [
      { qKey: 'learn.md.4.quiz1.q', optionsKeys: ['learn.md.4.quiz1.opt0','learn.md.4.quiz1.opt1'], answer: 0 },
      { qKey: 'learn.md.4.quiz2.q', optionsKeys: ['learn.md.4.quiz2.opt0','learn.md.4.quiz2.opt1'], answer: 1 },
      { qKey: 'learn.md.4.quiz3.q', optionsKeys: ['learn.md.4.quiz3.opt0','learn.md.4.quiz3.opt1'], answer: 0 },
      { qKey: 'learn.md.4.quiz4.q', optionsKeys: ['learn.md.4.quiz4.opt0','learn.md.4.quiz4.opt1'], answer: 1 },
      { qKey: 'learn.md.4.quiz5.q', optionsKeys: ['learn.md.4.quiz5.opt0','learn.md.4.quiz5.opt1'], answer: 0 },
    ],
    test: [
      { qKey: 'learn.md.4.test1.q', optionsKeys: ['learn.md.4.test1.opt0','learn.md.4.test1.opt1'], answer: 0 },
      { qKey: 'learn.md.4.test2.q', optionsKeys: ['learn.md.4.test2.opt0','learn.md.4.test2.opt1'], answer: 1 },
      { qKey: 'learn.md.4.test3.q', optionsKeys: ['learn.md.4.test3.opt0','learn.md.4.test3.opt1'], answer: 0 },
      { qKey: 'learn.md.4.test4.q', optionsKeys: ['learn.md.4.test4.opt0','learn.md.4.test4.opt1'], answer: 1 },
      { qKey: 'learn.md.4.test5.q', optionsKeys: ['learn.md.4.test5.opt0','learn.md.4.test5.opt1'], answer: 0 },
    ],
    simulator: true,
  },
];

export default LEARN_MODULES;
