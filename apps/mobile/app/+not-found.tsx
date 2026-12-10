import { pathLooksLikeEmployerRoute } from "@/lib/auth/employer-gate";
import { DataState } from "@/components/ui/DataState";
import { useThemeColors } from "@/lib/theme/colors";
import { Stack, usePathname, useRouter } from "expo-router";
import { useEffect } from "react";

export default function NotFoundScreen() {
  const pathname = usePathname();
  const router = useRouter();
  const theme = useThemeColors();
  const employerish = pathLooksLikeEmployerRoute(pathname);

  useEffect(() => {
    if (employerish) {
      router.replace("/employer-web");
    }
  }, [employerish, router]);

  return (
    <>
      <Stack.Screen
        options={{
          title: employerish ? "Employers" : "Not found",
          headerStyle: { backgroundColor: theme.paper },
          headerTintColor: theme.ink,
        }}
      />
      <DataState
        fill
        kind={employerish ? "info" : "empty"}
        glyph={employerish ? "↗" : "?"}
        title={employerish ? "Employer tools are on the web" : "We couldn’t find that screen"}
        body={
          employerish
            ? "Hiring dashboards live on OpenJobClaw for web. Candidates stay in the app."
            : "The link may be old or mistyped. Head home and pick up where you left off."
        }
        actionLabel={employerish ? "See how to continue" : "Go home"}
        onAction={() => router.replace(employerish ? "/employer-web" : "/welcome")}
      />
    </>
  );
}
