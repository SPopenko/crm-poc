import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Form,
  required,
  useAuthProvider,
  useNotify,
  useTranslate,
} from "ra-core";
import { useSetPassword, useSupabaseAccessToken } from "ra-supabase-core";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/admin/text-input";
import { Layout } from "@/components/supabase/layout";

interface SetPasswordFormData {
  password: string;
  confirmPassword: string;
}

export const SetPasswordPage = () => {
  const [loading, setLoading] = useState(false);

  const urlAccessToken = useSupabaseAccessToken({ redirectTo: false });
  const urlRefreshToken = useSupabaseAccessToken({
    parameterName: "refresh_token",
    redirectTo: false,
  });
  // Keep the tokens in memory only, and take them out of the address bar and
  // the browser history
  const [{ access_token, refresh_token }] = useState(() => ({
    access_token: urlAccessToken,
    refresh_token: urlRefreshToken,
  }));
  useEffect(() => {
    if (window.location.hash.includes("access_token=")) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.hash.split("?")[0],
      );
    }
  }, []);

  const notify = useNotify();
  const translate = useTranslate();
  const [, { mutateAsync: setPassword }] = useSetPassword();

  // The account the link is for is shown, and it must be the one signed in
  // here, if any
  const authProvider = useAuthProvider();
  const accounts = useQuery({
    queryKey: ["set-password-accounts", access_token],
    queryFn: () => authProvider!.getSetPasswordAccounts(access_token!),
    enabled: Boolean(access_token && authProvider?.getSetPasswordAccounts),
    retry: false,
    gcTime: 0,
  });

  const validate = (values: SetPasswordFormData) => {
    if (values.password !== values.confirmPassword) {
      return {
        password: "ra-supabase.validation.password_mismatch",
        confirmPassword: "ra-supabase.validation.password_mismatch",
      };
    }
    return {};
  };

  if (!access_token || !refresh_token) {
    if (process.env.NODE_ENV === "development") {
      console.error("Missing access_token or refresh_token for set password");
    }
    return (
      <Layout>
        <p>{translate("ra-supabase.auth.missing_tokens")}</p>
      </Layout>
    );
  }

  if (accounts.isPending && authProvider?.getSetPasswordAccounts) return null;

  if (accounts.isError) {
    return (
      <Layout>
        <p>{translate("ra-supabase.auth.missing_tokens")}</p>
      </Layout>
    );
  }

  if (accounts.data?.signedInAs) {
    return (
      <Layout>
        <p>
          {translate("crm.auth.set_password_other_account", {
            email: accounts.data.email,
            current: accounts.data.signedInAs,
            _: "This link is for %{email}, but you are signed in as %{current}. To set the password of %{email}, sign out first.",
          })}
        </p>
        <Button
          className="cursor-pointer"
          onClick={async () => {
            await authProvider!.signOutHere();
            await accounts.refetch();
          }}
        >
          {translate("ra.auth.logout")}
        </Button>
      </Layout>
    );
  }

  const submit = async (values: SetPasswordFormData) => {
    try {
      setLoading(true);
      // Another tab may have signed in since the page opened
      if ((await accounts.refetch()).data?.signedInAs) return;
      await setPassword({
        access_token,
        refresh_token,
        password: values.password,
      });
    } catch (error: any) {
      notify(
        typeof error === "string"
          ? error
          : typeof error === "undefined" || !error.message
            ? "ra.auth.sign_in_error"
            : error.message,
        {
          type: "warning",
          messageArgs: {
            _:
              typeof error === "string"
                ? error
                : error && error.message
                  ? error.message
                  : undefined,
          },
        },
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="flex flex-col space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          {translate("ra-supabase.set_password.new_password", {
            _: "Choose your password",
          })}
        </h1>
        {accounts.data?.email && (
          <p className="text-sm text-muted-foreground">{accounts.data.email}</p>
        )}
      </div>
      <Form
        className="space-y-8"
        onSubmit={submit as any}
        validate={validate as any}
      >
        <TextInput
          label={translate("ra.auth.password", {
            _: "Password",
          })}
          autoComplete="new-password"
          source="password"
          type="password"
          validate={required()}
        />
        <TextInput
          label={translate("crm.auth.confirm_password", {
            _: "Confirm password",
          })}
          source="confirmPassword"
          type="password"
          validate={required()}
        />
        <Button type="submit" className="cursor-pointer" disabled={loading}>
          {translate("ra.action.save")}
        </Button>
      </Form>
    </Layout>
  );
};

SetPasswordPage.path = "set-password";
