import { redirect } from "next/navigation";

// Online store setup now lives under Pharmacy Setup → Online Store.
export default function OldStoreSetupRedirect() {
  redirect("/dashboard/pharmacy/setup?tab=store");
}
