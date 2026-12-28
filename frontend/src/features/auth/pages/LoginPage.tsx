import { zodResolver } from "@hookform/resolvers/zod";
import { ToggleGroup } from "radix-ui";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AuthCard } from "../components/auth-card";
import { ErrorState } from "@/components/common/feedback";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { errorMessage } from "@/lib/api";
import { useDemoAccounts, useSignIn } from "../hooks/useAuth";
import { loginSchema, type LoginValues } from "../lib/auth.schema";

export function LoginPage() {
  const signIn = useSignIn();
  const navigate = useNavigate();
  const { state } = useLocation();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { getValues, reset } = form;
  const { errors, isSubmitting } = form.formState;
  const { email, password } = useWatch({ control: form.control });
  const demos = useDemoAccounts().data?.data;
  const defaultDemo = demos?.[0];
  const selectedDemo = demos?.find(
    (account) => account.email === email && account.password === password,
  );

  useEffect(() => {
    const values = getValues();
    if (defaultDemo && !values.email && !values.password) {
      reset({ email: defaultDemo.email, password: defaultDemo.password });
    }
  }, [defaultDemo, getValues, reset]);

  async function login(body: LoginValues) {
    form.clearErrors("root");
    try {
      const user = await signIn(body);
      navigate(
        user.mustChangePassword
          ? "/change-password"
          : state?.returnTo === "/my/assets"
            ? "/my/assets"
            : "/",
        { replace: true },
      );
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
    }
  }
  return (
    <AuthCard
      title="Sign in to AssetFlow"
      description="Use your work account to access asset management."
    >
      <form
        noValidate
        className="grid gap-3 sm:gap-4 [&_input]:pointer-coarse:min-h-11 [&_button[type=submit]]:pointer-coarse:min-h-11"
        onSubmit={form.handleSubmit(login)}
      >
        {!!demos?.length && (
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
              value={selectedDemo?.email ?? ""}
              disabled={isSubmitting}
              onValueChange={(value) => {
                const account = demos.find((demo) => demo.email === value);
                if (!account) return;
                reset({ email: account.email, password: account.password });
              }}
            >
              {demos.map((account) => (
                <ToggleGroup.Item
                  key={account.email}
                  value={account.email}
                  asChild
                >
                  <Button
                    type="button"
                    size="sm"
                    className="max-sm:px-2 max-sm:text-xs pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                    variant={account === selectedDemo ? "default" : "outline"}
                  >
                    {account.label}
                  </Button>
                </ToggleGroup.Item>
              ))}
            </ToggleGroup.Root>
            {selectedDemo && (
              <p className="text-xs text-muted-foreground">
                {selectedDemo.firstName} {selectedDemo.lastName}
              </p>
            )}
          </Alert>
        )}
        <FormField
          control={form.control}
          name="email"
          type="email"
          label="Work email"
          required
        />
        <FormField
          control={form.control}
          name="password"
          type="password"
          label="Password"
          required
        />
        {errors.root?.message && <ErrorState message={errors.root.message} />}
        <SubmitButton pending={isSubmitting}>Sign in</SubmitButton>
      </form>
    </AuthCard>
  );
}
