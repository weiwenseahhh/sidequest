import { redirect } from "next/navigation";

// The proxy normally sends visitors to /board or /sign-in before this runs.
export default function Home() {
  redirect("/board");
}
