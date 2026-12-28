export function ProfileSectionHeader({
  id,
  title,
  description,
}: {
  id: string;
  title: string;
  description: string;
}) {
  return (
    <header className="grid gap-1 border-b px-3 py-2.5 sm:px-6 lg:py-4">
      <h2 id={id} className="font-heading text-base leading-5 font-semibold">
        {title}
      </h2>
      <p className="text-xs leading-5 text-muted-foreground lg:text-sm">
        {description}
      </p>
    </header>
  );
}
