import { Platform } from "react-native";

// iPhone Home Screen app only: the built-in top safe-area padding leaves a big gap above the
// title. Trim it so the layout matches Android. (No effect on native apps or normal browsers.)
export const webSafeTop =
  Platform.OS === "web"
    ? { paddingTop: "max(0px, calc(env(safe-area-inset-top) - 36px))" }
    : {};
