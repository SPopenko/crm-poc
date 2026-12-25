import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter } from "react-router";

import { ThemeProvider } from "@/components/admin/theme-provider";
import { ApplyPage } from "@/components/atomic-crm/apply/ApplyPage";

const queryClient = new QueryClient();

/**
 * The public application form on its own, so that an applicant does not download
 * the CRM. It needs a Supabase backend: the form talks to the `apply` function.
 */
const PublicApply = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <HashRouter>
        <ApplyPage />
      </HashRouter>
    </ThemeProvider>
  </QueryClientProvider>
);

export default PublicApply;
