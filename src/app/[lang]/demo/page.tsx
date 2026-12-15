import { pageMetadata, type LangParams } from "@/i18n/seo";
import DemoPage from "@/components/landing-page/demo/demo";
import DnaSection from "@/components/landing-page/home/animated-dna";
import Cells from "@/components/landing-page/home/dna/cells";

export async function generateMetadata({ params }: LangParams) {
  return pageMetadata(params, "/demo", "Book a demo", "See how Medicules fits your hospital with a personalised walkthrough of records, billing, lab, pharmacy and wards.");
}

const page = () => {
  return (
    <div>
      <div className="relative w-full h-[210px] overflow-hidden bg-black">
        <Cells />
      </div>
      <DemoPage />
      <DnaSection />
    </div>
  );
};

export default page;
