import { auth } from "@clerk/nextjs/server";
import LearnPage from "@/components/learn/learn-home";
import Landing from "@/components/landing";

/**
 * "/" is the landing for visitors and Learn for signed-in learners. The
 * choice is made on the server so the landing is in the first HTML.
 */
export default async function Page() {
  const { userId } = await auth();
  return userId ? <LearnPage /> : <Landing />;
}
