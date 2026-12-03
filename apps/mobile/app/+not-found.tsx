import { pathLooksLikeEmployerRoute } from "@/lib/auth/employer-gate";
import { colors, fontSize } from "@hireasian/tokens";
import { Link, Stack, usePathname, useRouter } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";

export default function NotFoundScreen() {
  const pathname = usePathname();
  const router = useRouter();
  const employerish = pathLooksLikeEmployerRoute(pathname);

  useEffect(() => {
    if (employerish) {
      router.replace("/employer-web");
    }
  }, [employerish, router]);

  return (
    <>
      <Stack.Screen options={{ title: employerish ? "Employers" : "Not found" }} />
      <View style={styles.container}>
        <Text style={styles.title}>
          {employerish
            ? "Employer tools are on the web"
            : "This screen does not exist."}
        </Text>
        <Link href={employerish ? "/employer-web" : "/welcome"} style={styles.link}>
          <Text style={styles.linkText}>
            {employerish ? "See how to continue" : "Go home"}
          </Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
    padding: 24,
  },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: parseInt(fontSize.title, 10),
    color: colors.ink,
    textAlign: "center",
  },
  link: {
    marginTop: 16,
  },
  linkText: {
    fontFamily: "Inter_500Medium",
    fontSize: parseInt(fontSize.body, 10),
    color: colors.jade,
  },
});
