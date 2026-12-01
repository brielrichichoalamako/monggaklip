import { redirect } from "next/navigation";

/** Diganti onboarding (/onboarding). Tautan lama tetap diarahkan ke sana. */
export default function CompleteProfileRedirect() {
  redirect("/onboarding");
}
