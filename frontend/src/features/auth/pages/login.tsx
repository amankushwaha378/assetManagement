import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ToggleGroup } from "radix-ui";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ErrorState } from "@/components/common/feedback";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { api, errorMessage } from "@/lib/api";
import {
  clearPrivateQueries,
  sessionKey,
  sessionQuery,
} from "@/features/auth/session";

const loginSchema = z.object({
  email: z.email("Enter a valid work email address."),
  password: z.string().min(6, "Enter at least six characters."),
});

type LoginValues = z.infer<typeof loginSchema>;
type DemoAccount = LoginValues & {
  label: string;
  firstName: string;
  lastName: string;
};

export function Login() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { state } = useLocation();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { getValues, reset } = form;
  const { errors, isSubmitting } = form.formState;
  const { email, password } = useWatch({ control: form.control });
  const demos = useQuery({
    queryKey: ["demo-accounts"],
    queryFn: ({ signal }) =>
      api<DemoAccount[]>("/auth/demo-accounts", { signal }),
    enabled: import.meta.env.DEV,
    meta: { public: true },
    retry: false,
    refetchOnWindowFocus: false,
  }).data?.data;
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
      await api<unknown>("/auth/login", { method: "POST", body });
      await queryClient.cancelQueries({ queryKey: sessionKey });
      await clearPrivateQueries(queryClient);
      await queryClient.invalidateQueries({
        queryKey: sessionKey,
        refetchType: "none",
      });
      const user = await queryClient.fetchQuery(sessionQuery);
      if (!user) throw new Error("The login session could not be established.");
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
