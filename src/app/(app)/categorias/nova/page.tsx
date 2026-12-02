import type { Metadata } from "next";
import { PageHeader } from "@/components/bufunfa/page-header";
import { CategoryForm } from "../category-form";

export const metadata: Metadata = { title: "Nova categoria" };

export default function NovaCategoriaPage() {
  return (
    <>
      <PageHeader title="Nova categoria" />
      <CategoryForm />
    </>
  );
}
