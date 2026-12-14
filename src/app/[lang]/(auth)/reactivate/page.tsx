import ReactivateAccount from "@/components/auth/reactivate";
import { pageMetadata, type LangParams } from "@/i18n/seo";

export async function generateMetadata({ params }: LangParams) {
  return { ...(await pageMetadata(params, "/reactivate", "Restore your account")), robots: { index: false, follow: false } };
}

export default function Page() {
  return <ReactivateAccount />;
}
