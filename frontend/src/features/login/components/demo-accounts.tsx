import { ToggleGroup } from "radix-ui";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { DemoAccount } from "@/shared/auth/lib/auth.types";

export function DemoAccounts({
  accounts,
  selected,
  disabled,
  onSelect,
}: {
  accounts: DemoAccount[];
  selected?: DemoAccount;
  disabled: boolean;
  onSelect: (account: DemoAccount) => void;
}) {
  return (
    <Alert
      role="group"
      aria-labelledby="demo-accounts-title"
      className="gap-1.5 sm:gap-2"
    >
      <AlertTitle id="demo-accounts-title">Demo accounts</AlertTitle>
      <AlertDescription className="max-sm:text-xs max-sm:text-wrap">
        Choose a role to fill in its sign-in details.
      </AlertDescription>
      <ToggleGroup.Root
        type="single"
        aria-label="Demo role"
        className="flex flex-wrap gap-1 sm:gap-1.5"
        value={selected?.email ?? ""}
        disabled={disabled}
        onValueChange={(value) => {
          const account = accounts.find((demo) => demo.email === value);
          if (account) onSelect(account);
        }}
      >
        {accounts.map((account) => (
          <ToggleGroup.Item key={account.email} value={account.email} asChild>
            <Button
              type="button"
              size="sm"
              className="max-sm:px-2 max-sm:text-xs pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              variant={account === selected ? "default" : "outline"}
            >
              {account.label}
            </Button>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
      {selected && (
        <p className="text-xs text-muted-foreground">
          {selected.firstName} {selected.lastName}
        </p>
      )}
    </Alert>
  );
}
