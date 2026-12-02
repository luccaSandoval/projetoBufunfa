import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/bufunfa/page-header";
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
      <PageHeader title="Editar categoria" description={category.name} />
      <CategoryForm category={category} />
      <Separator className="my-8 max-w-lg" />
      <div className="max-w-lg">
        <DeleteCategoryButton categoryId={category.id} />
      </div>
    </>
  );
}
