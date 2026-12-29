import type { AssetDetail } from "@/lib/asset-records";
import { stamp } from "@/lib/record-format";
import { currency } from "../../lib/inventory-format";
import { AssetDetailField, AssetDetailPanel, assetFieldGrid } from "./detail-panel";
import { EditAssetDialog } from "./form-dialog";

export function AssetInformation({ asset }: { asset: AssetDetail }) {
  return (
    <AssetDetailPanel
      title="Asset Information"
      adornment={
        <div className="flex items-center gap-2">
          <span className="dash-mono">{asset.assetTag}</span>
          <EditAssetDialog asset={asset} />
        </div>
      }
    >
      <dl className={assetFieldGrid}>
        <AssetDetailField label="Manufacturer & Model">
          {asset.model.manufacturer} · {asset.model.modelName}
        </AssetDetailField>
        <AssetDetailField label="Category">{asset.model.category.name}</AssetDetailField>
        <AssetDetailField label="Serial Number" mono>
          {asset.serialNumber}
        </AssetDetailField>
        <AssetDetailField label="Department">{asset.department?.name}</AssetDetailField>
        <AssetDetailField label="Purchase Date" mono>
          {stamp(asset.purchaseDate)}
        </AssetDetailField>
        <AssetDetailField label="Purchase Cost" mono>
          {asset.purchaseCost == null
            ? "—"
            : currency.format(asset.purchaseCost)}
        </AssetDetailField>
        <AssetDetailField label="Warranty Expiry" mono>
          {asset.warrantyExpiry ? (
            <span
              style={{
                color:
                  asset.warrantyExpiry < new Date().toISOString().slice(0, 10)
                    ? "var(--dash-lost)"
                    : "var(--dash-available)",
              }}
            >
              {stamp(asset.warrantyExpiry)}
            </span>
          ) : (
            "—"
          )}
        </AssetDetailField>
        <AssetDetailField label="Asset Tag" mono>
          {asset.assetTag}
        </AssetDetailField>
      </dl>
    </AssetDetailPanel>
  );
}
