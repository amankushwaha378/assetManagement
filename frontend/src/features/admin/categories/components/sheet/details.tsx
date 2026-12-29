import { stamp } from "@/lib/record-format";
import { DetailSection } from "@/shared/asset-ui";
import type { Category } from "../../lib/types";

export function CategorySheetDetails({ category }: { category: Category }) {
  return (
    <DetailSection
      title="Category Information"
      fields={[
        { label: "Category Name", value: category.name },
        { label: "Description", value: category.description || "-" },
        { label: "Created Date", value: stamp(category.createdAt) },
      ]}
    />
  );
}
