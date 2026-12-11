import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubHeader } from "@/components/bufunfa/page-header";
import { Separator } from "@/components/ui/separator";
import { getCategory } from "@/lib/data/queries";
import { CategoryForm } from "../category-form";
import { DeleteCategoryButton } from "./delete-category-button";

export const metadata: Metadata = { title: "Editar categoria" };

export default async function EditarCategoriaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const category = await getCategory(id);
  if (!category) notFound();

  return (
    <>
      <div className="mx-auto max-w-2xl">
        <SubHeader kind="close" backHref="/categorias" overline={category.name} title="Editar categoria" />
      </div>
      <CategoryForm category={category} />
      <Separator className="mx-auto my-8 max-w-2xl" />
      <div className="mx-auto max-w-2xl">
        <DeleteCategoryButton categoryId={category.id} />
      </div>
    </>
  );
}
