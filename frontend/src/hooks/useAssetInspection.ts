import { createContext, useContext } from "react";

export type AssetDetailPerson = { id: number | null; name: string; label: string };
export type AssetDrawerSelection = {
  id: number;
  tag: string;
  person?: AssetDetailPerson;
};
export const InspectAssetContext = createContext<
  (id: number, tag: string, person?: AssetDetailPerson) => void
>(() => {});
export const useInspectAsset = () => useContext(InspectAssetContext);
