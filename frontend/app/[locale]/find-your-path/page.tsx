import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/src/i18n/routing";
import Footer from "@/app/components/Footer";
import FindPathExperience from "@/app/components/findPath/FindPathExperience";
import { getFindPathNames } from "@/app/lib/findPathNames.server";

/** Rendered per request, like the detail pages: the wording and names depend on the visitor's language. */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("findPath.meta");
  return { title: t("title"), description: t("description") };
}

/**
 * "Find your path": a short questionnaire that recommends majors, careers,
 * universities and scholarships. Open to everyone — an account is only asked
 * for when a student chooses to save their result.
 */
export default async function FindYourPathPage() {
  const locale = (await getLocale()) as Locale;
  const names = await getFindPathNames(locale);

  return (
    <div className="min-h-screen bg-powder text-blue-ink flex flex-col">
      <div className="flex-1 w-full px-4 sm:px-8 lg:px-[80px] py-8 sm:py-12 lg:py-16">
        <FindPathExperience names={names} />
      </div>
      <Footer />
    </div>
  );
}
