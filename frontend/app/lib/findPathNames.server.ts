import { getDataTranslations } from "@/app/lib/dataTranslations";
import { MAJORS_DATA } from "@/app/data/majors";
import { CAREERS_DATA } from "@/app/data/careers";
import { UNIVERSITIES_DATA } from "@/app/data/universities";
import type { Locale } from "@/src/i18n/routing";
import { EMPTY_NAMES, nameKey, type FindPathNames } from "@/app/lib/findPath";

interface NamedItem {
  name?: string;
  title?: string;
}

/**
 * Khmer names for the majors, careers and universities a result can show.
 *
 * The quiz backend returns names as the catalogue stores them, in English. The
 * site already keeps Khmer names in `data-translations`, keyed by the curated
 * id ("computer-science"), so this joins the two: majors and careers by their
 * English name (the curated file and the catalogue spell them the same way),
 * universities by slug (the catalogue's slug *is* the curated id).
 *
 * English needs no lookup, so it gets empty tables and the names pass through.
 * A name with no Khmer entry is simply absent from the table, and the card falls
 * back to the English name rather than showing a blank.
 */
export async function getFindPathNames(locale: Locale): Promise<FindPathNames> {
  if (locale === "en") return EMPTY_NAMES;

  const [majorText, careerText, universityText] = await Promise.all([
    getDataTranslations<NamedItem>(locale, "majors"),
    getDataTranslations<NamedItem>(locale, "careers"),
    getDataTranslations<NamedItem>(locale, "universities"),
  ]);

  const majorItems = (majorText.items ?? {}) as Record<string, NamedItem>;
  const careerItems = (careerText.items ?? {}) as Record<string, NamedItem>;
  const universityItems = (universityText.items ?? {}) as Record<string, NamedItem>;

  const majors: Record<string, string> = {};
  for (const major of MAJORS_DATA) {
    const translated = majorItems[major.id]?.name;
    if (translated) majors[nameKey(major.name)] = translated;
  }

  const careers: Record<string, string> = {};
  for (const career of CAREERS_DATA) {
    const translated = careerItems[career.id]?.title;
    if (translated) careers[nameKey(career.title)] = translated;
  }

  const universities: Record<string, string> = {};
  for (const university of UNIVERSITIES_DATA) {
    const translated = universityItems[university.id]?.name;
    if (translated) universities[university.id] = translated;
  }

  const fields: Record<string, string> = {};
  for (const category of majorText.categories ?? []) fields[category.id] = category.name;

  return { majors, careers, universities, fields };
}
