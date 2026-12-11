import type { Metadata } from "next";
import { SubHeader } from "@/components/bufunfa/page-header";
import { CategoryForm } from "../category-form";

export const metadata: Metadata = { title: "Nova categoria" };

export default function NovaCategoriaPage() {
  return (
    <>
      <div className="mx-auto max-w-2xl">
        <SubHeader kind="close" backHref="/categorias" title="Nova categoria" />
      </div>
      <CategoryForm />
    </>
  );
}
