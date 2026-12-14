import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { lightTheme, RainbowKitProvider } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import "@rainbow-me/rainbowkit/styles.css"; // RainbowKit 自带的样式，必须引入
import "./index.css";
import App from "./App.tsx";
import { config } from "./wagmi";

// wagmi 用 React Query 来缓存和刷新链上数据，所以需要创建一个 QueryClient
const queryClient = new QueryClient();

// RainbowKit 弹窗的主题，按钮颜色和页面保持一致
const theme = lightTheme({
  accentColor: "#a12042",
  accentColorForeground: "#fff",
  borderRadius: "large",
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* 三层 Provider 的顺序不能变：wagmi → React Query → RainbowKit */}
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        {/* showRecentTransactions：在账户弹窗里显示最近的交易 */}
        <RainbowKitProvider locale="zh-CN" theme={theme} modalSize="compact" showRecentTransactions>
          <App />
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </StrictMode>,
);
