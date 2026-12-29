import { stamp } from "@/lib/record-format";
import { DetailSection } from "@/shared/asset-ui";
import type { Model } from "../../lib/types";

export function ModelSheetDetails({ model }: { model: Model }) {
  return (
    <DetailSection
      title="Model Information"
      fields={[
        { label: "Manufacturer", value: model.manufacturer },
        { label: "Model Name", value: model.modelName },
        { label: "Category", value: model.category.name },
        { label: "Description", value: model.description || "—" },
        { label: "Tracked Assets", value: String(model.assetCount) },
        { label: "Created Date", value: stamp(model.createdAt) },
      ]}
    />
  );
}
