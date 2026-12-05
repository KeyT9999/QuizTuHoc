import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export const SITE_ORIGIN = 'https://www.quiztuhoc.io.vn';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');

/**
 * Format integer with Vietnamese dot thousands separator without relying on OS ICU data.
 */
export function formatViNumber(value) {
  const n = Math.max(0, Math.round(Number(value) || 0));
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Strip top-level ES import declarations via TypeScript AST so data files can be
 * evaluated cleanly in Node without pulling huge raw quiz text or browser modules.
 */
function stripImportsAst(sourceText, fileName) {
  const sf = ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.Latest, true);
  let result = '';
  let cursor = 0;

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt)) {
      result += sourceText.slice(cursor, stmt.pos);
      cursor = stmt.end;
    }
  }
  result += sourceText.slice(cursor);
  return result;
}

/**
 * Collect value-import identifiers from modules we want to stub with empty strings.
 */
function collectStubDeclarations(sourceText, fileName, keepSpecifiers) {
  const sf = ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.Latest, true);
  const stubs = [];

  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt)) continue;
    const clause = stmt.importClause;
    if (!clause || clause.isTypeOnly) continue;

    const spec = ts.isStringLiteral(stmt.moduleSpecifier) ? stmt.moduleSpecifier.text : '';
    if (keepSpecifiers.has(spec)) continue;

    if (clause.name) {
      stubs.push(`const ${clause.name.text} = "";`);
    }
    if (clause.namedBindings) {
      if (ts.isNamedImports(clause.namedBindings)) {
        for (const el of clause.namedBindings.elements) {
          if (el.isTypeOnly) continue;
          stubs.push(`const ${el.name.text} = "";`);
        }
      } else if (ts.isNamespaceImport(clause.namedBindings)) {
        stubs.push(`const ${clause.namedBindings.name.text} = {};`);
      }
    }
  }

  return stubs.join('\n');
}

async function importTranspiledTs(filePath, preamble = '', stripAllImports = false) {
  const rawSource = fs.readFileSync(filePath, 'utf8');
  const fileName = path.basename(filePath);
  const body = stripAllImports ? stripImportsAst(rawSource, fileName) : rawSource;
  const combined = preamble ? `${preamble}\n${body}` : body;

  const { outputText } = ts.transpileModule(combined, {
    fileName,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      importsNotUsedAsValues: ts.ImportsNotUsedAsValues.Remove,
      verbatimModuleSyntax: false,
    },
  });

  const dataUrl = `data:text/javascript;base64,${Buffer.from(outputText, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

function extractQuestionCount(quizSet) {
  if (typeof quizSet.questionCount === 'number' && Number.isFinite(quizSet.questionCount) && quizSet.questionCount > 0) {
    return Math.round(quizSet.questionCount);
  }
  for (const text of [quizSet.badge, quizSet.description]) {
    if (typeof text !== 'string' || !text) continue;
    const match = text.match(/(\d[\d.,]*)\s*câu/i);
    if (match) {
      const parsed = Number(match[1].replace(/[.,]/g, ''));
      if (Number.isFinite(parsed) && parsed > 0) {
        return Math.round(parsed);
      }
    }
  }
  return 0;
}

function cleanText(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

let cachedCatalogPromise = null;

/**
 * Load the full Quiz Tự Học SEO catalog directly from TypeScript source files.
 * Runs in ~200-350ms on Node 20/22/24 with zero extra npm dependencies.
 */
export async function loadSeoCatalog() {
  if (cachedCatalogPromise) {
    return cachedCatalogPromise;
  }

  cachedCatalogPromise = (async () => {
    const srcDataDir = path.join(ROOT_DIR, 'src', 'data');
    const srcUtilsDir = path.join(ROOT_DIR, 'src', 'utils');

    // 1. Load pure TS leaf modules (only type imports, zero browser APIs)
    const [braMod, fustationCoursesMod, fustationQuizSetsMod, flashcardMod, categoriesMod] = await Promise.all([
      importTranspiledTs(path.join(srcDataDir, 'bra301QuestionIds.ts')),
      importTranspiledTs(path.join(srcDataDir, 'fustationCourses.ts')),
      importTranspiledTs(path.join(srcDataDir, 'fustationQuizSets.ts')),
      importTranspiledTs(path.join(srcDataDir, 'flashcardData.ts')),
      importTranspiledTs(path.join(srcUtilsDir, 'courseCategories.ts')),
    ]);

    const braQuestionIds = braMod.BRA301_QUESTION_IDS;
    const fustationCourses = fustationCoursesMod.FUSTATION_NEW_COURSES;
    const fustationQuizSets = fustationQuizSetsMod.FUSTATION_QUIZ_SETS;
    const rawFlashcardSets = flashcardMod.FLASHCARD_SETS || [];
    const rawCategories = (categoriesMod.COURSE_CATEGORIES || []).filter((c) => c.key !== 'all');
    const getCourseCategories = categoriesMod.getCourseCategories;
    const categoryLabelMap = new Map(rawCategories.map((c) => [c.key, c.label]));

    // 2. Load courses.ts and quizSets.ts with shared data injected and raw text imports stubbed
    const bridgeKey = '__QUIZTUHOC_SEO_BRIDGE__';
    globalThis[bridgeKey] = {
      BRA301_QUESTION_IDS: braQuestionIds,
      FUSTATION_NEW_COURSES: fustationCourses,
      FUSTATION_QUIZ_SETS: fustationQuizSets,
    };

    let defaultCourses;
    let defaultQuizSets;
    try {
      const coursesFile = path.join(srcDataDir, 'courses.ts');
      const quizSetsFile = path.join(srcDataDir, 'quizSets.ts');
      const quizSetsRaw = fs.readFileSync(quizSetsFile, 'utf8');
      const quizSetStubs = collectStubDeclarations(
        quizSetsRaw,
        'quizSets.ts',
        new Set(['./bra301QuestionIds', './bra301KnowledgeGroups', './fustationQuizSets'])
      );

      const [coursesMod, quizSetsMod] = await Promise.all([
        importTranspiledTs(
          coursesFile,
          `const { FUSTATION_NEW_COURSES, BRA301_QUESTION_IDS } = globalThis.${bridgeKey};`,
          true
        ),
        importTranspiledTs(
          quizSetsFile,
          `const { BRA301_QUESTION_IDS, FUSTATION_QUIZ_SETS } = globalThis.${bridgeKey};\n${quizSetStubs}`,
          true
        ),
      ]);

      defaultCourses = coursesMod.DEFAULT_COURSES || [];
      defaultQuizSets = quizSetsMod.DEFAULT_QUIZ_SETS || [];
    } finally {
      delete globalThis[bridgeKey];
    }

    // 3. Group quiz sets by courseId with accurate per-set question counts
    const setsByCourseId = new Map();
    let totalQuizSetCount = 0;
    let totalQuestionsAll = 0;

    for (const rawSet of defaultQuizSets) {
      if (!rawSet || typeof rawSet.id !== 'string' || !rawSet.courseId) continue;
      const questionCount = extractQuestionCount(rawSet);
      const normalizedSet = {
        id: cleanText(rawSet.id),
        courseId: cleanText(rawSet.courseId),
        title: cleanText(rawSet.title),
        description: cleanText(rawSet.description),
        badge: cleanText(rawSet.badge || ''),
        questionCount,
      };
      totalQuizSetCount += 1;
      totalQuestionsAll += questionCount;

      const list = setsByCourseId.get(normalizedSet.courseId) || [];
      list.push(normalizedSet);
      setsByCourseId.set(normalizedSet.courseId, list);
    }

    // 4. Normalize all indexable courses (exclude 'flashcard' which routes to /flashcards)
    const seenIds = new Set();
    const courses = [];

    for (const rawCourse of defaultCourses) {
      if (!rawCourse || typeof rawCourse.id !== 'string') continue;
      const id = cleanText(rawCourse.id);
      if (!id || id === 'flashcard' || seenIds.has(id)) continue;
      seenIds.add(id);

      const code = cleanText(rawCourse.code || id.toUpperCase());
      const name = cleanText(rawCourse.name || code);
      const description = cleanText(rawCourse.description || '');
      const badge = cleanText(rawCourse.badge || '');
      const categories = getCourseCategories({ code, name, description });
      const primaryCategory = categories[0] || 'it';
      const primaryCategoryLabel = categoryLabelMap.get(primaryCategory) || 'Công nghệ thông tin';
      const categoryLabels = categories.map((key) => categoryLabelMap.get(key) || key);
      const quizSets = setsByCourseId.get(id) || [];
      const setCount = quizSets.length;
      const totalQuestions = quizSets.reduce((sum, s) => sum + s.questionCount, 0);
      const routePath = `/course/${encodeURIComponent(id)}`;

      courses.push({
        id,
        code,
        name,
        description,
        badge,
        category: primaryCategory,
        categories,
        primaryCategory,
        primaryCategoryLabel,
        categoryLabels,
        quizSets,
        setCount,
        totalQuestions,
        path: routePath,
        url: `${SITE_ORIGIN}${routePath}`,
      });
    }

    // 5. Normalize flashcard sets
    const flashcardSets = rawFlashcardSets.map((set) => ({
      id: cleanText(set.id),
      title: cleanText(set.title),
      description: cleanText(set.description),
      category: cleanText(set.category),
      badge: cleanText(set.badge || ''),
      cardCount: Array.isArray(set.cards) ? set.cards.length : 0,
      cards: Array.isArray(set.cards)
        ? set.cards.map((card) => ({
            id: card.id,
            term: cleanText(card.term),
            definition: cleanText(card.definition),
          }))
        : [],
    }));
    const totalFlashcards = flashcardSets.reduce((sum, set) => sum + set.cardCount, 0);

    const categories = rawCategories.map((cat) => ({
      key: cat.key,
      label: cat.label,
      shortLabel: cat.shortLabel,
    }));

    return {
      siteOrigin: SITE_ORIGIN,
      generatedDate: new Date().toISOString().slice(0, 10),
      allCourseCount: defaultCourses.length,
      courseCount: courses.length,
      quizSetCount: totalQuizSetCount,
      totalQuestions: totalQuestionsAll,
      courses,
      categories,
      flashcardSets,
      totalFlashcards,
    };
  })();

  return cachedCatalogPromise;
}
