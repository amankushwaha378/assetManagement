import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";
import { ErrorState } from "@/components/common/feedback";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { AuthCard } from "@/shared/auth/components/auth-card";
import { loginSchema, type LoginValues } from "@/shared/auth/lib/auth.schema";
import { useDemoAccounts, useSignIn } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api";
import { DemoAccounts } from "./components/demo-accounts";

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
          <DemoAccounts
            accounts={demos}
            selected={selectedDemo}
            disabled={isSubmitting}
            onSelect={({ email, password }) => reset({ email, password })}
          />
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
