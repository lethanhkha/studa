const config = {
  appId: "vn.studa.app",
  appName: "Studa",
  webDir: "dist",
  android: {
    allowMixedContent: false,
  },
  server: {
    androidScheme: "https",
  },
  plugins: {
    LocalNotifications: {
      smallIcon: "ic_stat_icon_config_sample",
      iconColor: "#2557A7",
    },
  },
};

export default config;
