/**
 * What each major is "made of", in the same tags the questions score.
 *
 * Weights run 0-3. They are a judgement call drawn from each major's subjects
 * and personality-fit text in the catalogue — not measured, and worth a
 * counsellor's review. Keyed by the major's exact `name`: a major an admin adds
 * later has no profile and is simply never recommended until one is written
 * here. (The alternative — guessing a profile from free text — would put
 * confident-looking scores on nothing.)
 *
 * Majors that look alike (Civil and Mechanical Engineering; the five computing
 * majors) share most of their profile on purpose: the questions cannot tell
 * them apart, and pretending they can would be false precision.
 */
import type { TagPoints } from './questions';

export const MAJOR_PROFILES: Record<string, TagPoints> = {
  // Technology & Computing
  'Computer Science': { TECH: 3, ANALYTICAL: 2, CREATIVE: 1 },
  'Artificial Intelligence': { TECH: 3, ANALYTICAL: 3 },
  'Data Science': { TECH: 2, ANALYTICAL: 3 },
  Cybersecurity: { TECH: 3, ANALYTICAL: 2, SOCIETY: 1 },
  'Information Technology': { TECH: 3, ANALYTICAL: 1, PEOPLE: 1 },

  // Business & Management
  'Business Administration': { BUSINESS: 3, PEOPLE: 3 },
  'Business Information Systems': { BUSINESS: 2, TECH: 2, ANALYTICAL: 1, PEOPLE: 1 },
  'Digital Business / Digital Economy': { BUSINESS: 3, TECH: 2, CREATIVE: 1 },
  'Finance & Banking': { BUSINESS: 3, ANALYTICAL: 3 },
  Accounting: { BUSINESS: 2, ANALYTICAL: 3 },
  Marketing: { BUSINESS: 2, CREATIVE: 2, PEOPLE: 2 },

  // Engineering & Architecture
  Architecture: { BUILD: 2, CREATIVE: 3, ANALYTICAL: 1 },
  'Civil Engineering': { BUILD: 3, ANALYTICAL: 2 },
  'Mechanical Engineering': { BUILD: 3, ANALYTICAL: 2 },
  'Electrical Engineering': { BUILD: 2, ANALYTICAL: 3, TECH: 1 },

  // Arts & Design
  'Graphic Design': { CREATIVE: 3, TECH: 1 },

  // Social Sciences & Humanities
  Economics: { ANALYTICAL: 3, SOCIETY: 2, BUSINESS: 1 },
  'International Relations': { SOCIETY: 3, PEOPLE: 2 },
  Law: { SOCIETY: 3, PEOPLE: 1, ANALYTICAL: 1 },

  // Tourism & Hospitality
  'Tourism & Hospitality Management': { SERVICE: 3, PEOPLE: 3 }
};

const BY_NAME = new Map(Object.entries(MAJOR_PROFILES).map(([name, p]) => [name.toLowerCase(), p]));

export const profileFor = (majorName: string): TagPoints | undefined =>
  BY_NAME.get(majorName.trim().toLowerCase());

/**
 * Rough yearly tuition in USD, by university slug.
 *
 * `universities.tuition_range` is free text ("$450 / semester", "Female: $650 /
 * year | Male: $800 / year"), so it cannot be compared with a budget directly.
 * These figures are read off that text by hand: semester prices doubled, and the
 * top of any range used, so a university is never called affordable when a
 * student could be charged more. Estimates for ordering results, not quotes —
 * they are never sent to the client.
 *
 * A university missing from this table (one added later) is reported as
 * "unknown" against a budget instead of being guessed at.
 */
export const UNIVERSITY_YEARLY_COST_USD: Record<string, number> = {
  rupp: 500, // $250-500 / year
  num: 600, // $600 / year (standard)
  rufa: 750, // $300-750 / year, by faculty
  itc: 800, // $650 (female) / $800 (male) per year
  uc: 900, // $450 / semester
  puc: 950, // $399-474.50 / semester
  rua: 1000, // $500 / semester
  cadt: 2500, // $2,500 / year
  up: 2726, // $534-1,363 / semester
  paragon: 4500, // $1,750-2,250 / semester
  aupp: 6000, // $3,000 / semester (single degree)
  dmuc: 10000 // $10,000 / year
};
