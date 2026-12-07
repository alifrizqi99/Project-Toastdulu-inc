import { getIngredientsPageDataAction } from "@/actions/ingredients";
import { IngredientsClient } from "@/components/ingredients/ingredients-client";

export const dynamic = "force-dynamic";

export default async function IngredientsPage() {
  const { ingredients, categories, units } = await getIngredientsPageDataAction();

  return (
    <IngredientsClient
      initialIngredients={ingredients}
      initialCategories={categories}
      initialUnits={units}
    />
  );
}
