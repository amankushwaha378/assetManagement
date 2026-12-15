import { MapPinPlus } from "lucide-react";
import { field, nameField, type CatalogConfig } from "../catalog-fields";

export const locationCatalog: CatalogConfig = {
  title: "Locations", singular: "Location", Icon: MapPinPlus,
  search: "Search site, address, city…",
  fields: [
    { ...nameField, label: "Location Name" }, { name: "address", label: "Street Address", type: "textarea", maxLength: 500 },
    { name: "city", label: "City", maxLength: 100 },
  ],
  columns: [field("Location Name", "name"), field("Address", "address"), field("City", "city"), field("Assets at Location", "assetCount")],
};
