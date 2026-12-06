import type { Metadata } from "next";
import { ClientList } from "./client-list";

export const metadata: Metadata = { title: "Clients" };

export default function ClientsPage() {
  return <ClientList />;
}
