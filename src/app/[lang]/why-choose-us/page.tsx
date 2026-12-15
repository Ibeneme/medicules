import { pageMetadata, type LangParams } from "@/i18n/seo";
import WhyChooseUsPage from "@/components/landing-page/why-choose-us/why-choose-us";

export async function generateMetadata({ params }: LangParams) {
  return pageMetadata(params, "/why-choose-us", "Why choose us", "Security, onboarding, support and data migration built around the people who use Medicules every day.");
}

const page = () => {
  return (
    <div>
      {" "}
      <WhyChooseUsPage />
    </div>
  );
};

export default page;
